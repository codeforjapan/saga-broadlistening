import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import { adminClient, cleanupTestUser, uniqueSuffix } from "../utils";

describe("Google ログインのユーザーの admin ロール", () => {
  const createdUserIds: string[] = [];

  afterEach(async () => {
    for (const id of createdUserIds) {
      await cleanupTestUser(id);
    }
    createdUserIds.length = 0;
  });

  it.each([
    "team-mir.ai",
    "example.com",
  ])("@%s のユーザーを作っても admin ロールは付かない", async (domain) => {
    const { data: created, error: createError } =
      await adminClient.auth.admin.createUser({
        email: `test-google-${uniqueSuffix()}@${domain}`,
        email_confirm: true,
        app_metadata: { provider: "google", providers: ["google"] },
      });
    if (createError) throw createError;
    const userId = created.user.id;
    createdUserIds.push(userId);

    // 管理 API は行を挿入したあとで provider を google にするので、挿入時のトリガーだけでは
    // 以前の仕組みが残っていても気づけない。ロールを付けていた関数を直接呼び、ないことも確かめる
    const { error: rpcError } = await (adminClient as SupabaseClient).rpc(
      "apply_admin_role_if_eligible",
      { target_user_id: userId }
    );
    expect(rpcError?.code).toBe("PGRST202");

    const { data, error } = await adminClient.auth.admin.getUserById(userId);
    if (error) throw error;
    expect(data.user.app_metadata.provider).toBe("google");
    expect(data.user.app_metadata.roles).toBeUndefined();
  });
});
