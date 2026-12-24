import "server-only";

import { randomBytes } from "node:crypto";
import {
  invalidateWebCache,
  WEB_CACHE_TAGS,
} from "@/lib/utils/cache-invalidation";
import { getErrorMessage } from "@/lib/utils/get-error-message";
import { prepareQuestionsForDuplication } from "../../shared/utils/prepare-questions-for-duplication";
import {
  createInterviewConfigRecord,
  createInterviewQuestions,
  deleteInterviewConfigRecord,
  findInterviewConfigById,
  findInterviewQuestionsByConfigId,
  findPolicyIdsByInterviewConfigId,
  linkPolicyToInterviewConfig,
} from "../repositories/interview-config-repository";

export type DuplicateInterviewConfigResult =
  | { success: true; data: { id: string } }
  | { success: false; error: string };

/** interview_configs.slug は NOT NULL かつ一意なため、複製時に採番する */
function buildDuplicatedSlug(originalSlug: string): string {
  return `${originalSlug}-copy-${randomBytes(4).toString("hex")}`;
}

/**
 * インタビュー設定を複製する（質問も含めてコピー）。認証は呼び出し側が済ませる。
 *
 * `options.targetBillId` を渡すと別の施策にコピーする。
 * 省略時は複製元と同じ施策に紐づける（従来動作）。
 * いずれの場合も新しい設定は status="closed" で作成する。
 */
export async function duplicateInterviewConfigWithQuestions(
  configId: string,
  options?: { targetBillId?: string }
): Promise<DuplicateInterviewConfigResult> {
  const [originalConfig, originalQuestions, linkedPolicyIds] =
    await Promise.all([
      findInterviewConfigById(configId),
      findInterviewQuestionsByConfigId(configId),
      findPolicyIdsByInterviewConfigId(configId),
    ]);

  if (!originalConfig) {
    return {
      success: false,
      error: "複製元のインタビュー設定が見つかりません",
    };
  }

  const targetBillId = options?.targetBillId ?? linkedPolicyIds[0];

  if (!targetBillId) {
    return {
      success: false,
      error: "複製元のインタビュー設定に施策が紐づいていません",
    };
  }

  // 新しい設定を作成（ステータスは終了状態で複製）
  let newConfig: { id: string };
  try {
    newConfig = await createInterviewConfigRecord({
      name: `${originalConfig.name}（コピー）`,
      slug: buildDuplicatedSlug(originalConfig.slug),
      status: "closed" as const,
      description: originalConfig.description,
      chat_model: originalConfig.chat_model,
      estimated_duration: originalConfig.estimated_duration,
      thumbnail_url: originalConfig.thumbnail_url,
      participation_mode: originalConfig.participation_mode,
      allowed_provider_keys: originalConfig.allowed_provider_keys,
      purpose_type: originalConfig.purpose_type,
      opinion_focus: originalConfig.opinion_focus,
      decided_matters: originalConfig.decided_matters,
      rating_enabled: originalConfig.rating_enabled,
      chat_log_public: originalConfig.chat_log_public,
    });
    await linkPolicyToInterviewConfig(targetBillId, newConfig.id);
  } catch (error) {
    return {
      success: false,
      error: `インタビュー設定の複製に失敗しました: ${getErrorMessage(error, "unknown error")}`,
    };
  }

  // 質問を複製
  if (originalQuestions.length > 0) {
    const newQuestions = prepareQuestionsForDuplication(
      originalQuestions,
      newConfig.id
    );

    try {
      await createInterviewQuestions(newQuestions);
    } catch (error) {
      // 質問の複製に失敗した場合、作成した設定も削除
      await deleteInterviewConfigRecord(newConfig.id);
      return {
        success: false,
        error: `質問の複製に失敗しました: ${getErrorMessage(error, "unknown error")}`,
      };
    }
  }

  await invalidateWebCache([WEB_CACHE_TAGS.INTERVIEW_CONFIGS]);

  return { success: true, data: { id: newConfig.id } };
}
