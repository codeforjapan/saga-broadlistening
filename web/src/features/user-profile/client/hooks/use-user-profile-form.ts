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
import { toUserProfileFormValues } from "../../shared/utils/parse-user-profile-input";

export interface UserProfileForm {
  /** 未選択は空文字（Select のプレースホルダーを出すため） */
  values: UserProfileFormValues;
  setValue: (name: keyof UserProfileFormValues, value: string) => void;
  /** 前に保存した値を読み終えたか。読み終える前に保存すると、その値を空で上書きしてしまう */
  isLoaded: boolean;
  isSaving: boolean;
  save: () => Promise<void>;
}

/** 属性の質問（STEP 2）の入力状態。前に保存した値があれば初期値にする */
export function useUserProfileForm(): UserProfileForm {
  const [entered, setEntered] = useState<Partial<UserProfileFormValues>>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const values = { ...EMPTY_USER_PROFILE_FORM_VALUES, ...entered };

  useEffect(() => {
    let cancelled = false;
    getMyUserProfile()
      .then((profile) => {
        if (cancelled || !profile) return;
        const saved = toUserProfileFormValues(profile, USER_PROFILE_OPTIONS);
        // 読み込み中にもう選んでいたら、その選択を優先する
        setEntered((current) => ({ ...saved, ...current }));
      })
      .catch((error) => {
        console.error("Failed to load user profile:", error);
      })
      .finally(() => {
        if (!cancelled) setIsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** 保存に失敗しても提出は止めない（属性は任意の回答なので） */
  const save = async () => {
    setIsSaving(true);
    try {
      const result = await saveMyUserProfile(values);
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
    values,
    setValue: (name, value) =>
      setEntered((current) => ({ ...current, [name]: value })),
    isLoaded,
    isSaving,
    save,
  };
}
