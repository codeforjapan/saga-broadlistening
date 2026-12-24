import "server-only";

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
 * 配下の意見を公開停止（review_status='hidden'）にしてから status を closed にして、
 * 一覧・公開から外す。
 *
 * 先に意見を公開停止してから設定を終了状態にする。この順序なら、途中で失敗しても
 * 「設定は募集中のまま／意見も公開のまま」の整合した状態になり、
 * 再実行で安全にやり直せる（いずれも冪等）。
 */
export async function closeInterviewConfigWithReports(
  configId: string
): Promise<void> {
  await unpublishReportsByConfigId(configId);
  await closeInterviewConfigRecord(configId);

  // web側のキャッシュを無効化
  // - INTERVIEW_CONFIGS: 公開設定の取得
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
