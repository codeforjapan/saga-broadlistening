"use server";

import { getAuthenticatedUser } from "@/features/interview-session/server/utils/verify-session-ownership";
import { USER_PROFILE_OPTIONS } from "../../shared/constants/user-profile-options";
import type {
  UserProfile,
  UserProfileFormValues,
} from "../../shared/types/user-profile";
import { parseUserProfileInput } from "../../shared/utils/parse-user-profile-input";
import {
  findUserProfileByUserId,
  upsertUserProfile,
} from "../repositories/user-profile-repository";

/** 自分の属性を取得する。未ログイン・未保存なら null */
export async function getMyUserProfile(): Promise<UserProfile | null> {
  const auth = await getAuthenticatedUser();
  if (!auth.authenticated) return null;
  return await findUserProfileByUserId(auth.userId);
}

/** 自分の属性のうち、選んだ項目だけを保存する。ほかの項目は前の回答を残す */
export async function saveMyUserProfile(
  input: Partial<UserProfileFormValues>
): Promise<{ success: boolean; error?: string }> {
  const profile = parseUserProfileInput(input, USER_PROFILE_OPTIONS);
  if (!profile) {
    return {
      success: false,
      error: "入力の形が正しくないか、選択肢にない値です",
    };
  }

  const auth = await getAuthenticatedUser();
  if (!auth.authenticated) {
    return { success: false, error: auth.error };
  }

  try {
    await upsertUserProfile(auth.userId, profile);
  } catch (error) {
    console.error("Failed to save user profile:", error);
    return { success: false, error: "属性の保存に失敗しました" };
  }

  return { success: true };
}
