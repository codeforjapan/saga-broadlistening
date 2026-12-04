"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { routes } from "@/lib/routes";
import { getErrorMessage } from "@/lib/utils/get-error-message";
import {
  duplicateVoiceSummary,
  publishVoiceSummaryById,
  saveVoiceSummaryDraft,
  unpublishVoiceSummaryById,
  type VoiceSummaryServiceResult,
} from "../services/voice-summary-service";

export type VoiceSummaryActionResult =
  | { success: true; id?: string }
  | { success: false; error: string; validationErrors?: string[] };

/** サービスの結果を画面向けの結果にし、成功時は画面を再検証する */
function toActionResult(
  result: VoiceSummaryServiceResult
): VoiceSummaryActionResult {
  if (!result.success) return result;
  revalidatePath(routes.interviewVoiceSummary(result.interviewConfigId));
  return result.id === undefined
    ? { success: true }
    : { success: true, id: result.id };
}

/** 下書きを保存する（記法の検証に通らなければ保存しない） */
export async function saveVoiceSummaryDraftAction(input: {
  id: string;
  contentMd: string;
}): Promise<VoiceSummaryActionResult> {
  try {
    const actor = await requireAdmin();
    return toActionResult(
      await saveVoiceSummaryDraft({ ...input, actorId: actor.id })
    );
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "保存できませんでした"),
    };
  }
}

/** 版を公開する（同じテーマで公開中だった版は公開終了になる） */
export async function publishVoiceSummaryAction(
  id: string
): Promise<VoiceSummaryActionResult> {
  try {
    await requireAdmin();
    return toActionResult(await publishVoiceSummaryById(id));
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "公開できませんでした"),
    };
  }
}

/** 公開中の版を非公開にする */
export async function unpublishVoiceSummaryAction(
  id: string
): Promise<VoiceSummaryActionResult> {
  try {
    await requireAdmin();
    return toActionResult(await unpublishVoiceSummaryById(id));
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "非公開にできませんでした"),
    };
  }
}

/** 版を複製して下書きを作る（公開中・公開終了の版を直すとき） */
export async function duplicateVoiceSummaryAction(
  id: string
): Promise<VoiceSummaryActionResult> {
  try {
    const actor = await requireAdmin();
    return toActionResult(await duplicateVoiceSummary(id, actor.id));
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "複製できませんでした"),
    };
  }
}
