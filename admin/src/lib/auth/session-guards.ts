/**
 * Supabase Auth の OAuth 2.1 サーバーが MCP クライアント向けに発行したトークンか。
 * こうしたトークンは admin MCP 専用で、管理画面のセッションとしては使わせない
 * （Supabase Auth の GET /user は OAuth のトークンも受け付けるため、Cookie に入れられると
 * 管理画面の認証を通ってしまう）。
 */
export function isOAuthClientToken(
  claims: Record<string, unknown> | null | undefined
): claims is Record<string, unknown> & { client_id: string } {
  const clientId = claims?.client_id;
  return typeof clientId === "string" && clientId.length > 0;
}

/**
 * アカウントが停止中か（Supabase Auth の banned_until が未来）。
 * auth-js の User 型には banned_until がないが、管理用 API の応答には含まれる。
 */
export function isUserBanned(user: unknown, now: Date = new Date()): boolean {
  const bannedUntil = (user as { banned_until?: unknown } | null)?.banned_until;
  if (typeof bannedUntil !== "string" || bannedUntil.length === 0) {
    return false;
  }
  const until = Date.parse(bannedUntil);
  return Number.isNaN(until) || until > now.getTime();
}
