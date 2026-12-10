import "server-only";

import { createAdminClient } from "@mirai-gikai/supabase";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { checkAdminPermission } from "@/lib/auth/permissions";
import { isUserBanned } from "@/lib/auth/session-guards";
import { parseMcpTokenClaims } from "../shared/utils/parse-mcp-token-claims";

/**
 * admin MCP の Bearer トークンを検証する。
 * Supabase Auth の OAuth 2.1 サーバーが発行したアクセストークンだけを受け付け、
 * トークンの持ち主がいまも管理者なら、その ID を操作者（AuthInfo.extra.actorId）にする。
 */
export async function verifyMcpToken(
  _req: Request,
  bearerToken?: string
): Promise<AuthInfo | undefined> {
  if (!bearerToken) return undefined;

  const supabase = createAdminClient();

  // 署名（JWKS）と有効期限を検証する
  const { data, error } = await supabase.auth.getClaims(bearerToken);
  if (error || !data) return undefined;

  const claims = parseMcpTokenClaims(data.claims);
  if (!claims) return undefined;

  // トークン内の app_metadata は発行時点の値なので、現在のユーザーで
  // 管理者か・停止されていないかを確かめる
  const { data: userData, error: userError } =
    await supabase.auth.admin.getUserById(claims.userId);
  if (
    userError ||
    !checkAdminPermission(userData.user) ||
    isUserBanned(userData.user)
  ) {
    return undefined;
  }

  return {
    token: bearerToken,
    clientId: claims.clientId,
    scopes: [],
    expiresAt: claims.expiresAt,
    extra: { actorId: claims.userId },
  };
}
