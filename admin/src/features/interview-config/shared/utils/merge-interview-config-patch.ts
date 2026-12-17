import type { InterviewConfig, InterviewConfigInput } from "../types";

/** 部分更新で渡せる項目。省略した項目は既存の値のまま変えない */
export type InterviewConfigPatch = Partial<InterviewConfigInput>;

/**
 * 既存の意見募集と紐づく施策IDに、部分更新の指定を重ねて、
 * 全項目そろった入力（interviewConfigSchema で検証できる形）を返す。
 *
 * - 省略（undefined）した項目は既存の値を使う
 * - null を明示した項目は、その項目を空にする
 * - policy_ids を省略したときは、既存の紐づけをそのまま渡す
 */
export function mergeInterviewConfigPatch(
  existing: InterviewConfig,
  linkedPolicyIds: string[],
  patch: InterviewConfigPatch
): InterviewConfigInput {
  return {
    name: patch.name ?? existing.name,
    slug: patch.slug ?? existing.slug,
    status: patch.status ?? existing.status,
    description:
      patch.description !== undefined
        ? patch.description
        : existing.description,
    chat_model:
      patch.chat_model !== undefined ? patch.chat_model : existing.chat_model,
    estimated_duration:
      patch.estimated_duration !== undefined
        ? patch.estimated_duration
        : existing.estimated_duration,
    thumbnail_url:
      patch.thumbnail_url !== undefined
        ? patch.thumbnail_url
        : existing.thumbnail_url,
    policy_ids: patch.policy_ids ?? linkedPolicyIds,
    participation_mode: patch.participation_mode ?? existing.participation_mode,
    // DB 上は string[]。値の妥当性は呼び出し側が interviewConfigSchema で再検証する
    allowed_provider_keys:
      patch.allowed_provider_keys ??
      (existing.allowed_provider_keys as InterviewConfigInput["allowed_provider_keys"]),
    purpose_type:
      patch.purpose_type !== undefined
        ? patch.purpose_type
        : existing.purpose_type,
    opinion_focus:
      patch.opinion_focus !== undefined
        ? patch.opinion_focus
        : existing.opinion_focus,
    decided_matters:
      patch.decided_matters !== undefined
        ? patch.decided_matters
        : existing.decided_matters,
    rating_enabled: patch.rating_enabled ?? existing.rating_enabled,
    chat_log_public: patch.chat_log_public ?? existing.chat_log_public,
  };
}
