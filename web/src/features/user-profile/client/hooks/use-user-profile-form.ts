"use client";

import { useEffect, useState } from "react";
import {
  getMyUserProfile,
  saveMyUserProfile,
} from "../../server/actions/user-profile-actions";
import {
  EMPTY_USER_PROFILE_FORM_VALUES,
  USER_PROFILE_OPTIONS,
} from "../../shared/constants/user-profile-options";
import type { UserProfileFormValues } from "../../shared/types/user-profile";
import { toUserProfileFormValues } from "../../shared/utils/to-user-profile-form-values";

export interface UserProfileForm {
  /** 未選択は空文字（Select のプレースホルダーを出すため） */
  values: UserProfileFormValues;
  setValue: (name: keyof UserProfileFormValues, value: string) => void;
  isSaving: boolean;
  save: () => Promise<void>;
}

/** 属性の質問（STEP 2）の入力状態。前に保存した値があれば初期値にする */
export function useUserProfileForm(): UserProfileForm {
  const [saved, setSaved] = useState(EMPTY_USER_PROFILE_FORM_VALUES);
  /** この画面で選んだ項目。保存するのはこれだけにして、触っていない項目は前の回答を残す */
  const [chosen, setChosen] = useState<Partial<UserProfileFormValues>>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMyUserProfile()
      .then((profile) => {
        if (cancelled || !profile) return;
        setSaved(toUserProfileFormValues(profile, USER_PROFILE_OPTIONS));
      })
      .catch((error) => {
        console.error("Failed to load user profile:", error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** 保存に失敗しても提出は止めない（属性は任意の回答なので） */
  const save = async () => {
    setIsSaving(true);
    try {
      const result = await saveMyUserProfile(chosen);
      if (!result.success) {
        console.error("Failed to save user profile:", result.error);
      }
    } catch (error) {
      console.error("Failed to save user profile:", error);
    } finally {
      setIsSaving(false);
    }
  };

  return {
    values: { ...saved, ...chosen },
    setValue: (name, value) =>
      setChosen((current) => ({ ...current, [name]: value })),
    isSaving,
    save,
  };
}
