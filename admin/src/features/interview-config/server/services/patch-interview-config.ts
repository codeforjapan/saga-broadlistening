import "server-only";

import {
  type InterviewConfigPatch,
  mergeInterviewConfigPatch,
} from "../../shared/utils/merge-interview-config-patch";
import {
  findInterviewConfigById,
  findPolicyIdsByInterviewConfigId,
} from "../repositories/interview-config-repository";
import {
  type SaveInterviewConfigResult,
  updateInterviewConfigWithValidation,
} from "./save-interview-config";

/**
 * 意見募集を部分更新する。指定しなかった項目は既存の値のまま変えない。
 * 既存の値とマージした全項目を、全項目更新と同じ検証・書き込みに通す。
 * 認証は呼び出し側が済ませる。
 */
export async function patchInterviewConfig(
  configId: string,
  patch: InterviewConfigPatch
): Promise<SaveInterviewConfigResult> {
  const [existing, linkedPolicyIds] = await Promise.all([
    findInterviewConfigById(configId),
    findPolicyIdsByInterviewConfigId(configId),
  ]);
  if (!existing) {
    return { success: false, error: "インタビュー設定が見つかりません" };
  }
  return updateInterviewConfigWithValidation(
    configId,
    mergeInterviewConfigPatch(existing, linkedPolicyIds, patch)
  );
}
