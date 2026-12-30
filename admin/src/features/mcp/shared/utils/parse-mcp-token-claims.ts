import { isOAuthClientToken } from "@/lib/auth/session-guards";

export type McpTokenClaims = {
  userId: string;
  clientId: string;
  expiresAt: number | undefined;
};

/**
 * 署名を検証済みの JWT クレームが、MCP 用の OAuth アクセストークンとして使えるかを判定する。
 * - Supabase Auth の OAuth 2.1 サーバーが発行したトークンだけを通す（client_id がある）。
 *   管理画面のログインセッションのトークンには client_id がないので拒否する。
 * - 匿名ユーザーと、ログインユーザー以外のロールは拒否する。
 * 管理者かどうかはトークン発行時点の値ではなく、呼び出し側で現在のユーザーを見て判定する。
 */
export function parseMcpTokenClaims(
  claims: Record<string, unknown>
): McpTokenClaims | null {
  const { sub, role, aud, is_anonymous, exp } = claims;
  if (typeof sub !== "string" || sub.length === 0) return null;
  if (!isOAuthClientToken(claims)) return null;
  if (role !== "authenticated") return null;
  const audiences = Array.isArray(aud) ? aud : [aud];
  if (!audiences.includes("authenticated")) return null;
  if (is_anonymous === true) return null;
  return {
    userId: sub,
    clientId: claims.client_id,
    expiresAt: typeof exp === "number" ? exp : undefined,
  };
}
