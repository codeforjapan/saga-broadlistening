import "server-only";

import { createAdminClient } from "@mirai-gikai/supabase";
import type { UserProfile } from "../../shared/types/user-profile";

/** ユーザーの属性を取得する。まだ保存していなければ null */
export async function findUserProfileByUserId(
  userId: string
): Promise<UserProfile | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("user_profiles")
    .select("age_group, gender, area, has_prior_submission")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch user profile: ${error.message}`);
  }

  return data
    ? {
        ageGroup: data.age_group,
        gender: data.gender,
        area: data.area,
        hasPriorSubmission: data.has_prior_submission,
      }
    : null;
}

/** ユーザーの属性を保存する。まだなければ作り、あれば渡した項目だけを上書きする */
export async function upsertUserProfile(
  userId: string,
  profile: Partial<UserProfile>
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase.from("user_profiles").upsert(
    // undefined の項目は送られず、保存済みの値が残る
    {
      user_id: userId,
      age_group: profile.ageGroup,
      gender: profile.gender,
      area: profile.area,
      has_prior_submission: profile.hasPriorSubmission,
    },
    { onConflict: "user_id" }
  );

  if (error) {
    throw new Error(`Failed to save user profile: ${error.message}`);
  }
}
