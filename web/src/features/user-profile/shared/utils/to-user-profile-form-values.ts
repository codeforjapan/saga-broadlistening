import type {
  UserProfileOption,
  UserProfileOptions,
} from "../constants/user-profile-options";
import type { UserProfile, UserProfileFormValues } from "../types/user-profile";

/**
 * 保存済みの属性を STEP 2 の初期値にする純粋関数。
 * 前の選択肢で保存した値（60s_over など）は今の選択肢にないので、未選択として見せる
 */
export function toUserProfileFormValues(
  profile: UserProfile,
  options: UserProfileOptions
): UserProfileFormValues {
  return {
    ageGroup: keepIfOffered(profile.ageGroup, options.ageGroup),
    gender: keepIfOffered(profile.gender, options.gender),
    area: keepIfOffered(profile.area, options.area),
    priorSubmission: toPriorSubmissionValue(profile.hasPriorSubmission),
  };
}

function keepIfOffered(
  value: string | null,
  options: readonly UserProfileOption[]
): string {
  return options.find((option) => option.value === value)?.value ?? "";
}

function toPriorSubmissionValue(hasPriorSubmission: boolean | null): string {
  if (hasPriorSubmission === null) return "";
  return hasPriorSubmission ? "yes" : "no";
}
