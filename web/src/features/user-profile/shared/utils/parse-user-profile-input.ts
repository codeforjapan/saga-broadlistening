import type {
  UserProfileOption,
  UserProfileOptions,
} from "../constants/user-profile-options";
import type { UserProfile, UserProfileFormValues } from "../types/user-profile";

/**
 * クライアントから届いた属性を確かめる純粋関数。
 * 未選択（undefined・null・空文字）は null にし、選択肢にないコードが来たら null を返す
 */
export function parseUserProfileInput(
  input: Partial<Record<keyof UserProfileFormValues, unknown>>,
  options: UserProfileOptions
): UserProfile | null {
  const ageGroup = parseChoice(input.ageGroup, options.ageGroup);
  const gender = parseChoice(input.gender, options.gender);
  const area = parseChoice(input.area, options.area);
  const priorSubmission = parseChoice(
    input.priorSubmission,
    options.priorSubmission
  );
  if (
    ageGroup === undefined ||
    gender === undefined ||
    area === undefined ||
    priorSubmission === undefined
  ) {
    return null;
  }
  return {
    ageGroup,
    gender,
    area,
    hasPriorSubmission:
      priorSubmission === null ? null : priorSubmission === "yes",
  };
}

/** 未選択なら null、選択肢にあればその値、どちらでもなければ undefined */
function parseChoice(
  value: unknown,
  options: readonly UserProfileOption[]
): string | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  return options.some((option) => option.value === value) ? value : undefined;
}

/**
 * 保存済みの属性を STEP 2 の初期値にする純粋関数。
 * 前の選択肢で保存した値（60s_over など）は今の選択肢にないので、未選択に戻す。
 * 残すと、保存のときに選択肢にない値として全項目が断られてしまう
 */
export function toUserProfileFormValues(
  profile: UserProfile,
  options: UserProfileOptions
): UserProfileFormValues {
  const keepIfOffered = (
    value: string | null,
    choices: readonly UserProfileOption[]
  ) => parseChoice(value, choices) ?? "";

  return {
    ageGroup: keepIfOffered(profile.ageGroup, options.ageGroup),
    gender: keepIfOffered(profile.gender, options.gender),
    area: keepIfOffered(profile.area, options.area),
    priorSubmission:
      profile.hasPriorSubmission === null
        ? ""
        : profile.hasPriorSubmission
          ? "yes"
          : "no",
  };
}
