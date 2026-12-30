import type { SupabaseClient, User } from "@supabase/supabase-js";
import { isOAuthClientToken } from "./session-guards";

/**
 * Cookie のセッションから管理画面のユーザーを得る。管理画面のセッションを読むときは必ずこれを使う。
 * Supabase Auth の GET /user は MCP 用の OAuth トークンも受け付けるので、
 * それが Cookie に入っていても管理画面のセッションとしては扱わない（null を返す）。
 */
export async function getDashboardSessionUser(
  auth: SupabaseClient["auth"]
): Promise<User | null> {
  const {
    data: { user },
  } = await auth.getUser();
  if (!user) return null;

  const { data } = await auth.getClaims();
  return isOAuthClientToken(data?.claims) ? null : user;
}
