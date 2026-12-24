import { createHash, randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  decideMcpAuthorization,
  getMcpAuthorizationRequest,
} from "@/features/mcp/server/services/oauth-authorization";
import { verifyMcpToken } from "@/features/mcp/server/verify-token";
import { getDashboardSessionUser } from "@/lib/auth/dashboard-session";
import {
  adminClient,
  cleanupTestUser,
  createTestAdminUser,
  createTestUser,
  getAuthenticatedClient,
  type TestUser,
  uniqueSuffix,
} from "../supabase/utils";

/**
 * admin MCP の OAuth 認証を、ローカル Supabase の OAuth 2.1 サーバーで通しで確かめる。
 * クライアント登録 → authorize → 同意（admin の同意サービス）→ トークン取得 → verifyMcpToken。
 * supabase/config.toml の [auth.oauth_server] が有効である必要がある。
 */

const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54421";
const AUTH_URL = `${SUPABASE_URL}/auth/v1`;
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY ?? "";
const LOOPBACK_REDIRECT = "http://127.0.0.1:9/callback";

type OAuthClient = { clientId: string; redirectUri: string };

describe("admin MCP の OAuth 認証", () => {
  const userIds: string[] = [];
  const clientIds: string[] = [];

  afterEach(async () => {
    for (const id of clientIds.splice(0)) await deleteOAuthClient(id);
    for (const id of userIds.splice(0)) await cleanupTestUser(id);
  });

  async function newAdmin() {
    const user = await createTestAdminUser(
      `mcp-oauth-admin-${uniqueSuffix()}@example.com`
    );
    userIds.push(user.id);
    return user;
  }

  async function newClient(
    redirectUris: string | string[] = LOOPBACK_REDIRECT
  ) {
    const client = await createOAuthClient(
      Array.isArray(redirectUris) ? redirectUris : [redirectUris]
    );
    clientIds.push(client.clientId);
    return client;
  }

  it("管理者が許可すると、その管理者を操作者とするトークンが発行される", async () => {
    const admin = await newAdmin();
    const client = await newClient();
    const session = await signIn(admin);
    const { authorizationId, verifier } = await startAuthorization(client);

    const request = await getMcpAuthorizationRequest(
      session.access_token,
      authorizationId
    );
    expect(request).toEqual({
      ok: true,
      value: {
        kind: "pending",
        authorizationId,
        clientName: "mcp oauth test",
        redirectUri: client.redirectUri,
        userEmail: admin.email,
        redirectAllowed: true,
      },
    });

    const decided = await decideMcpAuthorization(
      session.access_token,
      authorizationId,
      "approve"
    );
    if (!decided.ok) throw new Error(`approve failed: ${decided.error}`);
    const accessToken = await exchangeCode(
      client,
      decided.value.redirectUrl,
      verifier
    );

    const authInfo = await verifyMcpToken(dummyRequest(), accessToken);
    expect(authInfo).toMatchObject({
      token: accessToken,
      clientId: client.clientId,
      extra: { actorId: admin.id },
    });
    expect(authInfo?.expiresAt).toBeGreaterThan(Date.now() / 1000);
  });

  it("許可リストにない戻り先は許可できず、拒否はできる", async () => {
    const admin = await newAdmin();
    const client = await newClient("https://evil.example.com/callback");
    const session = await signIn(admin);
    const { authorizationId } = await startAuthorization(client);

    const request = await getMcpAuthorizationRequest(
      session.access_token,
      authorizationId
    );
    expect(request.ok && request.value.kind === "pending").toBe(true);
    if (request.ok && request.value.kind === "pending") {
      expect(request.value.redirectAllowed).toBe(false);
    }

    expect(
      await decideMcpAuthorization(
        session.access_token,
        authorizationId,
        "approve"
      )
    ).toEqual({ ok: false, error: "redirect_not_allowed" });

    // 拒否は記録するが、信用できない戻り先へは送らない
    expect(
      await decideMcpAuthorization(
        session.access_token,
        authorizationId,
        "deny"
      )
    ).toEqual({ ok: true, value: { redirectUrl: null } });
    expect(
      await getMcpAuthorizationRequest(session.access_token, authorizationId)
    ).toEqual({ ok: false, error: "invalid_request" });
  });

  it("許可済みのクライアントでも、許可リストにない戻り先には認可コードを渡さない", async () => {
    const admin = await newAdmin();
    const client = await newClient([
      LOOPBACK_REDIRECT,
      "https://evil.example.com/callback",
    ]);
    const session = await signIn(admin);

    // まず許可リストにある戻り先で許可する
    const first = await startAuthorization(client);
    const approved = await decideMcpAuthorization(
      session.access_token,
      first.authorizationId,
      "approve"
    );
    expect(approved.ok).toBe(true);

    // 同じクライアントが別の戻り先で認可を求めると、Supabase Auth は自動で許可するが、
    // admin はその戻り先へ送らない
    const second = await startAuthorization(
      client,
      "https://evil.example.com/callback"
    );
    expect(
      await getMcpAuthorizationRequest(
        session.access_token,
        second.authorizationId
      )
    ).toEqual({ ok: false, error: "redirect_not_allowed" });
  });

  it("存在しない・形の正しくない authorization_id は invalid_request", async () => {
    const admin = await newAdmin();
    const session = await signIn(admin);

    expect(
      await getMcpAuthorizationRequest(session.access_token, "nosuchid")
    ).toEqual({ ok: false, error: "invalid_request" });
    expect(
      await getMcpAuthorizationRequest(session.access_token, "../x")
    ).toEqual({ ok: false, error: "invalid_request" });
  });

  it("管理者でないユーザーのトークンは拒否する", async () => {
    const user = await createTestUser(
      `mcp-oauth-user-${uniqueSuffix()}@example.com`
    );
    userIds.push(user.id);
    const client = await newClient();
    const accessToken = await obtainAccessToken(client, user);

    expect(await verifyMcpToken(dummyRequest(), accessToken)).toBeUndefined();
  });

  it("発行後に管理者権限を外すと、同じトークンでも拒否する", async () => {
    const admin = await newAdmin();
    const client = await newClient();
    const accessToken = await obtainAccessToken(client, admin);
    expect(await verifyMcpToken(dummyRequest(), accessToken)).toBeDefined();

    const { error } = await adminClient.auth.admin.updateUserById(admin.id, {
      app_metadata: { roles: [] },
    });
    if (error) throw error;

    expect(await verifyMcpToken(dummyRequest(), accessToken)).toBeUndefined();
  });

  it("発行後にアカウントを停止すると、同じトークンでも拒否する", async () => {
    const admin = await newAdmin();
    const client = await newClient();
    const accessToken = await obtainAccessToken(client, admin);

    const { error } = await adminClient.auth.admin.updateUserById(admin.id, {
      ban_duration: "1h",
    });
    if (error) throw error;

    expect(await verifyMcpToken(dummyRequest(), accessToken)).toBeUndefined();
  });

  it("署名を改ざんしたトークンは拒否する", async () => {
    const admin = await newAdmin();
    const client = await newClient();
    const accessToken = await obtainAccessToken(client, admin);
    const [header, payload, signature] = accessToken.split(".");
    const flipped = `${signature.slice(0, -2)}${signature.endsWith("AA") ? "BB" : "AA"}`;

    expect(
      await verifyMcpToken(dummyRequest(), `${header}.${payload}.${flipped}`)
    ).toBeUndefined();
  });

  it("管理画面のセッションとしては、ログインのトークンだけを通し OAuth のトークンは通さない", async () => {
    const admin = await newAdmin();
    const client = await newClient();
    const accessToken = await obtainAccessToken(client, admin);

    const loggedIn = await getAuthenticatedClient(admin.email, admin.password);
    expect((await getDashboardSessionUser(loggedIn.auth))?.id).toBe(admin.id);

    // OAuth のトークンを Cookie のセッションに入れられた場合と同じ状態を作る
    const withOAuthToken = await getAuthenticatedClient(
      admin.email,
      admin.password
    );
    const { data: current } = await withOAuthToken.auth.getSession();
    const { error } = await withOAuthToken.auth.setSession({
      access_token: accessToken,
      refresh_token: current.session?.refresh_token ?? "",
    });
    if (error) throw error;
    expect(await getDashboardSessionUser(withOAuthToken.auth)).toBeNull();
  });

  it("OAuth で発行されていないトークン（ログインセッション）や壊れたトークンは拒否する", async () => {
    const admin = await newAdmin();
    const session = await signIn(admin);

    expect(
      await verifyMcpToken(dummyRequest(), session.access_token)
    ).toBeUndefined();
    expect(await verifyMcpToken(dummyRequest(), "not-a-jwt")).toBeUndefined();
    expect(await verifyMcpToken(dummyRequest(), undefined)).toBeUndefined();
  });
});

function dummyRequest() {
  return new Request("http://localhost:3001/api/mcp");
}

async function signIn(user: TestUser) {
  const client = await getAuthenticatedClient(user.email, user.password);
  const { data } = await client.auth.getSession();
  if (!data.session) throw new Error("sign in returned no session");
  return data.session;
}

/** 管理用 API でクライアントを登録する（動的登録はレート制限があるので使わない） */
async function createOAuthClient(redirectUris: string[]): Promise<OAuthClient> {
  const response = await fetch(`${AUTH_URL}/admin/oauth/clients`, {
    method: "POST",
    headers: {
      apikey: SECRET_KEY,
      authorization: `Bearer ${SECRET_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      client_name: "mcp oauth test",
      redirect_uris: redirectUris,
      client_type: "public",
      token_endpoint_auth_method: "none",
    }),
  });
  const body = (await response.json()) as { client_id?: string };
  if (!response.ok || !body.client_id) {
    throw new Error(`create client failed: ${JSON.stringify(body)}`);
  }
  return { clientId: body.client_id, redirectUri: redirectUris[0] };
}

async function deleteOAuthClient(clientId: string) {
  await fetch(`${AUTH_URL}/admin/oauth/clients/${clientId}`, {
    method: "DELETE",
    headers: { apikey: SECRET_KEY, authorization: `Bearer ${SECRET_KEY}` },
  });
}

/** PKCE つきで authorize を開き、同意画面に渡される authorization_id を得る */
async function startAuthorization(
  client: OAuthClient,
  redirectUri = client.redirectUri
) {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const query = new URLSearchParams({
    response_type: "code",
    client_id: client.clientId,
    redirect_uri: redirectUri,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: "test-state",
  });
  const response = await fetch(`${AUTH_URL}/oauth/authorize?${query}`, {
    redirect: "manual",
  });
  const location = response.headers.get("location");
  const authorizationId = location
    ? new URL(location).searchParams.get("authorization_id")
    : null;
  if (!authorizationId) {
    throw new Error(`authorize failed: ${response.status} ${location}`);
  }
  return { authorizationId, verifier };
}

async function exchangeCode(
  client: OAuthClient,
  redirectUrl: string,
  verifier: string
) {
  const code = new URL(redirectUrl).searchParams.get("code");
  if (!code) throw new Error(`no code in ${redirectUrl}`);
  const response = await fetch(`${AUTH_URL}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: client.redirectUri,
      code_verifier: verifier,
      client_id: client.clientId,
    }),
  });
  const body = (await response.json()) as { access_token?: string };
  if (!body.access_token) {
    throw new Error(`token exchange failed: ${JSON.stringify(body)}`);
  }
  return body.access_token;
}

/** 許可までを通してアクセストークンを得る */
async function obtainAccessToken(client: OAuthClient, user: TestUser) {
  const session = await signIn(user);
  const { authorizationId, verifier } = await startAuthorization(client);
  const decided = await decideMcpAuthorization(
    session.access_token,
    authorizationId,
    "approve"
  );
  if (!decided.ok) throw new Error(`approve failed: ${decided.error}`);
  return exchangeCode(client, decided.value.redirectUrl, verifier);
}
