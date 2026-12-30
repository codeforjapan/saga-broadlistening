import "server-only";

import { archivePublishedVoiceSummaryByConfigId } from "@/features/voice-summary/server/repositories/voice-summary-repository";
import {
  invalidateWebCache,
  WEB_CACHE_TAGS,
} from "@/lib/utils/cache-invalidation";
import {
  closeInterviewConfigRecord,
  unpublishReportsByConfigId,
  updateInterviewConfigStatusToDraft,
} from "../repositories/interview-config-repository";

/**
 * インタビュー設定を「削除」する（物理削除ではない）。認証は呼び出し側が済ませる。
 * 配下の意見（review_status='hidden'）と、公開中のみんなの声 まとめ（status='archived'）を
 * 公開停止にしてから status を closed にして、一覧・公開から外す。
 *
 * 設定を終了状態にするのは最後。途中で失敗しても設定は元の状態のまま残るので、
 * もう一度実行してやり直せる（いずれも冪等）。
 */
export async function closeInterviewConfigWithReports(
  configId: string
): Promise<void> {
  await unpublishReportsByConfigId(configId);
  await archivePublishedVoiceSummaryByConfigId(configId);
  await closeInterviewConfigRecord(configId);

  // web側のキャッシュを無効化
  // - INTERVIEW_CONFIGS: 公開設定・公開中のみんなの声 まとめの取得
  // - BILLS: 施策一覧の「AIインタビュー受付中」バッジ・施策ページの公開意見件数
  await invalidateWebCache([
    WEB_CACHE_TAGS.BILLS,
    WEB_CACHE_TAGS.INTERVIEW_CONFIGS,
  ]);
}

/** インタビュー設定を下書きに戻す。認証は呼び出し側が済ませる */
export async function revertInterviewConfigToDraftRecord(
  configId: string
): Promise<void> {
  await updateInterviewConfigStatusToDraft(configId);
  await invalidateWebCache([WEB_CACHE_TAGS.INTERVIEW_CONFIGS]);
}
