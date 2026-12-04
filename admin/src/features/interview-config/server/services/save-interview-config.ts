import "server-only";

import { parseAiConfig, resolveModelId } from "@mirai-gikai/shared/ai/config";
import {
  getModelPricing,
  parseModelPricingOverrides,
} from "@mirai-gikai/shared/ai/pricing";
import {
  invalidateWebCache,
  WEB_CACHE_TAGS,
} from "@/lib/utils/cache-invalidation";
import {
  type InterviewConfigInput,
  interviewConfigSchema,
} from "../../shared/types";
import { findPublishBlockReason } from "../../shared/utils/publish-requirement";
import { toConfigRecord } from "../../shared/utils/to-config-record";
import {
  closeOtherOpenConfigs,
  createInterviewConfigRecord,
  findInterviewQuestionsByConfigId,
  findPolicyIdsByInterviewConfigId,
  replacePolicyLinksForConfig,
  updateInterviewConfigRecord,
} from "../repositories/interview-config-repository";

export type SaveInterviewConfigResult =
  | { success: true; data: { id: string } }
  | { success: false; error: string };

/** 選ばれたモデルの料金が引けることを確かめる。引けなければ throw する */
function assertModelPricing(chatModel: string | null | undefined): void {
  const modelId = resolveModelId(
    parseAiConfig(process.env),
    "interview",
    chatModel || undefined
  );
  if (
    !getModelPricing(
      modelId,
      parseModelPricingOverrides(process.env.AI_MODEL_PRICING)
    )
  ) {
    throw new Error(
      "このモデルの料金が未設定です。AI_MODEL_PRICINGを設定してください。"
    );
  }
}

/**
 * 新しいインタビュー設定を検証して作成し、指定された施策に紐づける。
 * 認証は呼び出し側（Server Action / MCP）が済ませる。
 *
 * `input.policy_ids` が空（または未指定）なら施策に紐づかない
 * 抽象テーマ型の意見募集になる。
 * 検証エラー・料金未設定・DBエラーは throw、公開条件を満たさないときは success: false。
 */
export async function createInterviewConfigWithValidation(
  input: InterviewConfigInput,
  /** 作成の直後に登録する質問の数（AI生成で確定した、プレビュー中の質問） */
  options?: { pendingQuestionCount?: number }
): Promise<SaveInterviewConfigResult> {
  const validatedData = interviewConfigSchema.parse(input);
  const publishBlockReason = findPublishBlockReason({
    status: validatedData.status,
    questionCount: options?.pendingQuestionCount ?? 0,
  });
  if (publishBlockReason) {
    return { success: false, error: publishBlockReason };
  }
  assertModelPricing(validatedData.chat_model);
  const policyIds = validatedData.policy_ids ?? [];

  // 募集中にする場合、同じ施策の他の募集中設定を終了する
  if (validatedData.status === "open") {
    await closeOtherOpenConfigs(policyIds);
  }

  const data = await createInterviewConfigRecord(toConfigRecord(validatedData));

  // 施策との紐づけ（policies_interview_configs）。
  // 作成直後は外す紐付けがないので、更新と同じ関数で一括投入できる
  await replacePolicyLinksForConfig(data.id, policyIds);

  await invalidateWebCache([WEB_CACHE_TAGS.INTERVIEW_CONFIGS]);

  return { success: true, data: { id: data.id } };
}

/**
 * 既存のインタビュー設定を検証して更新する（全項目の上書き）。
 * 認証は呼び出し側が済ませる。
 *
 * `input.policy_ids` を渡した場合のみ、施策との紐づけを指定された集合に揃える。
 * 未指定なら紐づけには触れない。
 */
export async function updateInterviewConfigWithValidation(
  configId: string,
  input: InterviewConfigInput
): Promise<SaveInterviewConfigResult> {
  const validatedData = interviewConfigSchema.parse(input);
  assertModelPricing(validatedData.chat_model);

  if (validatedData.status === "open") {
    const questions = await findInterviewQuestionsByConfigId(configId);
    const publishBlockReason = findPublishBlockReason({
      status: validatedData.status,
      questionCount: questions.length,
    });
    if (publishBlockReason) {
      return { success: false, error: publishBlockReason };
    }
  }

  // 紐づけの更新は、募集中の重複チェックより先に行う。
  // 新しく紐づけた施策側の募集中設定も終了対象に含めるため。
  if (validatedData.policy_ids) {
    await replacePolicyLinksForConfig(configId, validatedData.policy_ids);
  }

  // 募集中にする場合、同じ施策の他の募集中設定を終了する。
  // 紐付けを更新した場合は書き込んだ集合がそのまま対象になるので読み直さない
  if (validatedData.status === "open") {
    const policyIds =
      validatedData.policy_ids ??
      (await findPolicyIdsByInterviewConfigId(configId));
    await closeOtherOpenConfigs(policyIds, configId);
  }

  const data = await updateInterviewConfigRecord(configId, {
    ...toConfigRecord(validatedData),
    updated_at: new Date().toISOString(),
  });

  await invalidateWebCache([WEB_CACHE_TAGS.INTERVIEW_CONFIGS]);

  return { success: true, data: { id: data.id } };
}
