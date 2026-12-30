"use server";

import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { getErrorMessage } from "@/lib/utils/get-error-message";
import type { InterviewConfigInput } from "../../shared/types";
import {
  closeInterviewConfigWithReports,
  revertInterviewConfigToDraftRecord,
} from "../services/close-interview-config";
import { duplicateInterviewConfigWithQuestions } from "../services/duplicate-interview-config";
import {
  createInterviewConfigWithValidation,
  updateInterviewConfigWithValidation,
} from "../services/save-interview-config";

export type InterviewConfigResult =
  | { success: true; data: { id: string } }
  | { success: false; error: string };

/**
 * 新しいインタビュー設定を作成し、指定された施策に紐づける。
 *
 * `input.policy_ids` が空（または未指定）なら施策に紐づかない
 * 抽象テーマ型の意見募集になる。
 */
export async function createInterviewConfig(
  input: InterviewConfigInput,
  /** 作成の直後に登録する質問の数（AI生成で確定した、プレビュー中の質問） */
  options?: { pendingQuestionCount?: number }
): Promise<InterviewConfigResult> {
  try {
    await requireAdmin();
    return await createInterviewConfigWithValidation(input, options);
  } catch (error) {
    console.error("Create interview config error:", error);
    return {
      success: false,
      error: getErrorMessage(
        error,
        "インタビュー設定の作成中にエラーが発生しました"
      ),
    };
  }
}

/**
 * 作成直後の質問の登録に失敗したとき、意見募集を下書きに戻す。
 * 質問が0件のまま募集中にしないため（募集中にする条件は findPublishBlockReason）。
 */
export async function revertInterviewConfigToDraft(
  configId: string
): Promise<InterviewConfigResult> {
  try {
    await requireAdmin();
    await revertInterviewConfigToDraftRecord(configId);
    return { success: true, data: { id: configId } };
  } catch (error) {
    console.error("Revert interview config error:", error);
    return {
      success: false,
      error: getErrorMessage(error, "下書きに戻せませんでした"),
    };
  }
}

/**
 * 既存のインタビュー設定を更新する。
 *
 * `input.policy_ids` を渡した場合のみ、施策との紐づけを指定された集合に揃える。
 * 未指定なら紐づけには触れない。
 */
export async function updateInterviewConfig(
  configId: string,
  input: InterviewConfigInput
): Promise<InterviewConfigResult> {
  try {
    await requireAdmin();
    return await updateInterviewConfigWithValidation(configId, input);
  } catch (error) {
    console.error("Update interview config error:", error);
    return {
      success: false,
      error: getErrorMessage(
        error,
        "インタビュー設定の更新中にエラーが発生しました"
      ),
    };
  }
}

/**
 * インタビュー設定を複製する（質問も含めてコピー）
 *
 * `options.targetBillId` を渡すと別の施策にコピーする。
 * 省略時は複製元と同じ施策に紐づける（従来動作）。
 * いずれの場合も新しい設定は status="closed" で作成する。
 */
export async function duplicateInterviewConfig(
  configId: string,
  options?: { targetBillId?: string }
): Promise<InterviewConfigResult> {
  try {
    await requireAdmin();
    return await duplicateInterviewConfigWithQuestions(configId, options);
  } catch (error) {
    console.error("Duplicate interview config error:", error);
    return {
      success: false,
      error: getErrorMessage(
        error,
        "インタビュー設定の複製中にエラーが発生しました"
      ),
    };
  }
}

/**
 * インタビュー設定を削除する（status を closed にして公開から外す。管理画面の一覧には「終了」として残る）
 */
export async function deleteInterviewConfig(
  configId: string
): Promise<InterviewConfigResult> {
  try {
    await requireAdmin();
    await closeInterviewConfigWithReports(configId);
    return { success: true, data: { id: configId } };
  } catch (error) {
    console.error("Delete interview config error:", error);
    return {
      success: false,
      error: getErrorMessage(
        error,
        "インタビュー設定の削除中にエラーが発生しました"
      ),
    };
  }
}
