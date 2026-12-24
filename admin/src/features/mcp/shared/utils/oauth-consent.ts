/** OAuth の戻り先として既定で許すループバックのホスト（ローカルで動く MCP クライアント用） */
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * ADMIN_MCP_OAUTH_ALLOWED_REDIRECT_ORIGINS（カンマ区切り）を、比較用のオリジンの一覧にする。
 * URL として読めないものは捨てる。
 */
export function parseAllowedRedirectOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
    .flatMap((value) => {
      try {
        return [new URL(value).origin];
      } catch {
        return [];
      }
    });
}

/**
 * 同意画面で「許可」してよい戻り先（redirect_uri）か。
 * 動的クライアント登録は誰でもできるので、偽のアプリに認可コードを渡さないよう戻り先を絞る。
 * - http のループバック（localhost / 127.0.0.1 / [::1]、ポートは任意）
 * - allowedOrigins に含まれるオリジン（https のみ）
 */
export function isAllowedRedirectUri(
  redirectUri: string,
  allowedOrigins: readonly string[]
): boolean {
  let url: URL;
  try {
    url = new URL(redirectUri);
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  if (url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname)) {
    return true;
  }
  return url.protocol === "https:" && allowedOrigins.includes(url.origin);
}

/** Supabase Auth が同意画面に渡す authorization_id の形か（英数字のみ） */
export function isValidAuthorizationId(value: string | null | undefined) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

/**
 * 同意画面のクエリ error に載せる理由のコード。
 * - invalid_request: 認可リクエストがない・期限切れ・同意 API が失敗した
 * - redirect_not_allowed: 戻り先が許可リストに入っていない
 * - denied: 信用できない戻り先への認可を拒否した（その戻り先へは送らない）
 */
export type OAuthConsentNotice =
  | "invalid_request"
  | "redirect_not_allowed"
  | "denied";

/** 同意画面に出す文言。クエリの error（理由のコード）から決める。知らないコードは null */
export function oauthConsentErrorMessage(code: string | null | undefined) {
  switch (code) {
    case "denied":
      return "拒否しました。このページを閉じてください。";
    case "redirect_not_allowed":
      return "このアプリの戻り先は許可されていないため、許可できません。";
    case "invalid_request":
      return "認可リクエストが見つからないか、期限が切れています。MCP クライアントから接続をやり直してください。";
    default:
      return null;
  }
}
