import "server-only";

import { env } from "@/lib/env";
import {
  isAllowedRedirectUri,
  isValidAuthorizationId,
  type OAuthConsentNotice,
  parseAllowedRedirectOrigins,
} from "../../shared/utils/oauth-consent";
import { getSupabaseAuthUrl } from "../oauth-metadata";

/**
 * Supabase Auth の OAuth 2.1 サーバーの同意 API を、ログイン中の管理者のアクセストークンで呼ぶ。
 * @supabase/supabase-js 2.74 には auth.oauth.* がないので REST を直接呼ぶ。
 * - GET  /auth/v1/oauth/authorizations/{authorization_id}
 * - POST /auth/v1/oauth/authorizations/{authorization_id}/consent  { action: "approve" | "deny" }
 */

export type McpAuthorizationRequest =
  | {
      kind: "pending";
      authorizationId: string;
      clientName: string;
      redirectUri: string;
      userEmail: string | null;
      /** 戻り先が許可リストに入っているか。入っていなければ許可できない */
      redirectAllowed: boolean;
    }
  | {
      /** 同じクライアントをすでに許可している。redirectUrl へすぐ戻す */
      kind: "already_consented";
      redirectUrl: string;
    };

/** 失敗の理由（OAuthConsentNotice のうち denied 以外） */
export type McpAuthorizationError = Exclude<OAuthConsentNotice, "denied">;

export type McpAuthorizationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: McpAuthorizationError };

type AuthorizationDetailsResponse = {
  authorization_id?: string;
  redirect_uri?: string;
  redirect_url?: string;
  client?: { id?: string; name?: string };
  user?: { id?: string; email?: string };
};

function allowedRedirectOrigins(): string[] {
  return parseAllowedRedirectOrigins(env.mcpOAuthAllowedRedirectOrigins);
}

async function callAuthorizationApi(
  accessToken: string,
  path: string,
  init?: RequestInit
): Promise<AuthorizationDetailsResponse | null> {
  const response = await fetch(
    `${getSupabaseAuthUrl()}/oauth/authorizations/${path}`,
    {
      ...init,
      headers: {
        apikey: env.supabasePublishableKey,
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
      },
      cache: "no-store",
    }
  );
  if (!response.ok) {
    console.error(
      `Supabase OAuth authorization API failed: ${response.status} ${await response.text()}`
    );
    return null;
  }
  return (await response.json()) as AuthorizationDetailsResponse;
}

/** 同意画面に出す内容を取得する */
export async function getMcpAuthorizationRequest(
  accessToken: string,
  authorizationId: string
): Promise<McpAuthorizationResult<McpAuthorizationRequest>> {
  if (!isValidAuthorizationId(authorizationId)) {
    return { ok: false, error: "invalid_request" };
  }
  const details = await callAuthorizationApi(
    accessToken,
    encodeURIComponent(authorizationId)
  );
  if (!details) return { ok: false, error: "invalid_request" };

  // 同じクライアントをすでに許可していると、Supabase Auth はこの取得の時点で自動で許可し、
  // 認可コードつきの戻り先を返す。許可済みのクライアントが別の戻り先も登録していると
  // そこへコードが渡るので、ここでも戻り先を確かめる
  if (!details.authorization_id && details.redirect_url) {
    if (!isAllowedRedirectUri(details.redirect_url, allowedRedirectOrigins())) {
      return { ok: false, error: "redirect_not_allowed" };
    }
    return {
      ok: true,
      value: { kind: "already_consented", redirectUrl: details.redirect_url },
    };
  }
  if (!details.authorization_id || !details.redirect_uri) {
    return { ok: false, error: "invalid_request" };
  }

  return {
    ok: true,
    value: {
      kind: "pending",
      authorizationId: details.authorization_id,
      clientName: details.client?.name || "（名前のないアプリ）",
      redirectUri: details.redirect_uri,
      userEmail: details.user?.email ?? null,
      redirectAllowed: isAllowedRedirectUri(
        details.redirect_uri,
        allowedRedirectOrigins()
      ),
    },
  };
}

/**
 * 認可リクエストを許可または拒否し、MCP クライアントへ戻す URL を返す。
 * 許可するときは、戻り先が許可リストに入っているかをサーバー側で確かめ直す。
 * 拒否したときは、戻り先が許可リストにない（信用できない）なら redirectUrl を null にし、
 * 管理者をそこへ送らない。
 */
export async function decideMcpAuthorization(
  accessToken: string,
  authorizationId: string,
  action: "approve" | "deny"
): Promise<McpAuthorizationResult<{ redirectUrl: string | null }>> {
  if (!isValidAuthorizationId(authorizationId)) {
    return { ok: false, error: "invalid_request" };
  }
  // 許可する前に戻り先を確かめる（許可リスト外なら同意を記録しない）。
  // 同意 API の応答の戻り先も下で確かめ直す（自動許可などで変わりうるため）
  if (action === "approve") {
    const request = await getMcpAuthorizationRequest(
      accessToken,
      authorizationId
    );
    if (!request.ok) return request;
    if (request.value.kind === "already_consented") {
      return { ok: true, value: { redirectUrl: request.value.redirectUrl } };
    }
    if (!request.value.redirectAllowed) {
      return { ok: false, error: "redirect_not_allowed" };
    }
  }

  const result = await callAuthorizationApi(
    accessToken,
    `${encodeURIComponent(authorizationId)}/consent`,
    { method: "POST", body: JSON.stringify({ action }) }
  );
  if (!result?.redirect_url) return { ok: false, error: "invalid_request" };
  if (!isAllowedRedirectUri(result.redirect_url, allowedRedirectOrigins())) {
    return action === "deny"
      ? { ok: true, value: { redirectUrl: null } }
      : { ok: false, error: "redirect_not_allowed" };
  }
  return { ok: true, value: { redirectUrl: result.redirect_url } };
}
