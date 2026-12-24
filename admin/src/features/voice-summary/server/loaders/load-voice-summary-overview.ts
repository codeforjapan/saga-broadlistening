import "server-only";

import { countPublicOpinionsByInterviewConfigId } from "@mirai-gikai/shared/report-publication/count-public-reports";
import {
  canGenerateVoiceSummary,
  MIN_OPINIONS_FOR_VOICE_SUMMARY,
} from "@mirai-gikai/shared/voice-summary/threshold";
import { findInterviewConfigNameById } from "@mirai-gikai/topic-analysis-core/repository";
import {
  findPublishedAnalysisVersionId,
  listVoiceSummaries,
} from "../repositories/voice-summary-repository";

/**
 * テーマの声のまとめの概要を読む（認証は呼び出し側で行う）。
 * テーマが存在しなければ null。
 */
export async function loadVoiceSummaryOverview(interviewConfigId: string) {
  const [configName, summaries, publishedAnalysisVersionId, opinionCount] =
    await Promise.all([
      findInterviewConfigNameById(interviewConfigId),
      listVoiceSummaries(interviewConfigId),
      findPublishedAnalysisVersionId(interviewConfigId),
      countPublicOpinionsByInterviewConfigId(interviewConfigId),
    ]);

  if (configName === null) return null;

  const disabledReason = !canGenerateVoiceSummary(opinionCount)
    ? `公開された意見が${MIN_OPINIONS_FOR_VOICE_SUMMARY}件以上あるテーマで生成できます（現在${opinionCount}件）。少ない件数でまとめると内容を盛っているように見えるためです`
    : publishedAnalysisVersionId === null
      ? "公開中のトピック分析がありません。先にトピック分析を公開してください"
      : null;

  return {
    configName,
    summaries,
    publishedAnalysisVersionId,
    opinionCount,
    disabledReason,
  };
}
