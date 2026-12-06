import { getDashboardSessionUser } from "@/lib/auth/dashboard-session";
import { checkAdminPermission } from "@/lib/auth/permissions";
import { createAuthClient } from "@/lib/supabase/auth";

/**
 * 現在のユーザーが管理者権限を持っているかチェックする
 * @returns 管理者の場合はuser、そうでない場合はnull
 */
export async function getCurrentAdmin() {
  const authClient = await createAuthClient();
  const user = await getDashboardSessionUser(authClient);
  return user && checkAdminPermission(user) ? user : null;
}

/**
 * 管理者のセッションのアクセストークンを返す（Supabase Auth の API を本人として呼ぶとき用）。
 * 管理者でなければエラー、セッションがなければ null。
 */
export async function requireAdminAccessToken(): Promise<string | null> {
  await requireAdmin();
  const authClient = await createAuthClient();
  const {
    data: { session },
  } = await authClient.getSession();
  return session?.access_token ?? null;
}

/**
 * 現在のユーザーが管理者としてログインしているかチェックする
 * 管理者でない場合はエラーを投げる
 */
export async function requireAdmin() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    throw new Error("管理者権限が必要です");
  }

  return admin;
}
