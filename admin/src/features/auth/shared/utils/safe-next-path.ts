import { routes } from "@/lib/routes";

/** ログイン後の戻り先をクエリで受け取るときのパラメータ名 */
export const LOGIN_NEXT_PARAM = "next";

/** Google ログインのあいだ戻り先を預けておく Cookie の名前 */
export const LOGIN_NEXT_COOKIE = "admin_login_next";

/**
 * ログイン後の戻り先として使ってよい値なら返し、だめなら null を返す。
 * 外部サイトへ飛ばされないよう、同じオリジンの相対パス（"/" で始まり "//" や "/\" で始まらない）だけを許す。
 * ログイン画面自体へ戻すとループするので拒否する。
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/")) return null;
  if (value.startsWith("//") || value.startsWith("/\\")) return null;
  // 制御文字（改行など）を含むものは拒否する
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) return null;
  }
  const pathname = value.split(/[?#]/, 1)[0];
  const login = routes.login();
  if (pathname === login || pathname.startsWith(`${login}/`)) return null;
  return value;
}
