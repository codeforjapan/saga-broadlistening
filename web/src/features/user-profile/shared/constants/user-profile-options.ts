import { BRAND_CONFIG } from "@mirai-gikai/branding/config";
import type { UserProfileFormValues } from "../types/user-profile";

export interface UserProfileOption {
  /** DB（user_profiles）に保存するコード */
  value: string;
  label: string;
}

/** 「回答しない」。何も選んでいない状態（null）と区別するため、専用のコードで保存する */
const NO_ANSWER_OPTION: UserProfileOption = {
  value: "no_answer",
  label: "回答しない",
};

/** STEP 2 の質問ごとの選択肢 */
export type UserProfileOptions = Record<
  keyof UserProfileFormValues,
  readonly UserProfileOption[]
>;

export const USER_PROFILE_OPTIONS: UserProfileOptions = {
  ageGroup: [
    { value: "10s", label: "10代以下" },
    { value: "20s", label: "20代" },
    { value: "30s", label: "30代" },
    { value: "40s", label: "40代" },
    { value: "50s", label: "50代" },
    { value: "60s", label: "60代" },
    { value: "70s", label: "70代" },
    { value: "80s", label: "80代" },
    { value: "90s_over", label: "90代以上" },
  ],
  gender: [
    { value: "male", label: "男性" },
    { value: "female", label: "女性" },
    { value: "other", label: "その他" },
    NO_ANSWER_OPTION,
  ],
  // 区分は自治体ごとに違うのでブランド設定から取る
  area: [...BRAND_CONFIG.respondentAreaOptions, NO_ANSWER_OPTION],
  priorSubmission: [
    { value: "yes", label: "ある" },
    { value: "no", label: "ない" },
  ],
};

/** 何も選んでいない STEP 2 の入力値 */
export const EMPTY_USER_PROFILE_FORM_VALUES: UserProfileFormValues = {
  ageGroup: "",
  gender: "",
  area: "",
  priorSubmission: "",
};
