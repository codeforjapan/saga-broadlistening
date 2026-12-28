import { z } from "zod";
import type {
  UserProfileOption,
  UserProfileOptions,
} from "../constants/user-profile-options";
import type { UserProfile } from "../types/user-profile";

/**
 * クライアントから届いた属性を確かめる純粋関数。
 * 選んだ項目だけを返す（届かなかった項目はキーごと入れない）。
 * 選択肢にないコードや、オブジェクトでない入力なら null を返す
 */
export function parseUserProfileInput(
  input: unknown,
  options: UserProfileOptions
): Partial<UserProfile> | null {
  const result = z
    .object({
      ageGroup: choiceSchema(options.ageGroup),
      gender: choiceSchema(options.gender),
      area: choiceSchema(options.area),
      priorSubmission: choiceSchema(options.priorSubmission),
    })
    .safeParse(input);
  if (!result.success) return null;

  const { priorSubmission, ...profile } = result.data;
  return priorSubmission === undefined
    ? profile
    : { ...profile, hasPriorSubmission: priorSubmission === "yes" };
}

function choiceSchema(options: readonly UserProfileOption[]) {
  return z.enum(options.map((option) => option.value)).optional();
}
