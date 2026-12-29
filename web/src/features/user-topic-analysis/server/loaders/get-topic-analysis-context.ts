import "server-only";

import type { PublicTopicAnalysis } from "@mirai-gikai/topic-analysis-core/public-server";
import type { InterviewTarget } from "@/features/interview-config/shared/types/interview-target";
import { countPublicOpinionsByInterviewConfigId } from "@/features/interview-report/server/repositories/interview-report-repository";
import { getVoiceSummaryHref } from "@/features/voice-summary/server/loaders/get-voice-summary-href";
import { getPublicTopicAnalysisByInterviewConfigId } from "./get-public-topic-analysis";
import {
  getTopicAnalysisSubject,
  type TopicAnalysisSubjectContext,
} from "./get-topic-analysis-subject";

/**
 * トピック分析を表示するページを描くのに必要な一式。
 *
 * 対象の解決（getTopicAnalysisSubject）に、公開中の分析・公開意見件数・まとめへのリンクを足したもの。
 * 分析を出さない画面（回答一覧など）は重い分析取得を避けるため、対象の解決だけを使う。
 */
export type TopicAnalysisContext = TopicAnalysisSubjectContext & {
  /** 公開中のトピック分析。公開版が無ければ null（呼び出し側で「準備中」扱い） */
  analysis: PublicTopicAnalysis | null;
  /** 公開意見の件数。回答件数ピルと引用リンクの k-匿名性ゲート判定に使う */
  publicOpinionCount: number;
  /** みんなの声のまとめへのリンク。公開中のまとめがなければ null */
  summaryHref: string | null;
};

/**
 * 起点（施策 / テーマ）からトピック分析ページの一式を解決する。
 *
 * 対象が存在しない・公開されていない場合は null（呼び出し側で notFound() にする）。
 * 分析・公開意見件数・まとめは互いに独立なので並列で引き、意見募集が未解決なら
 * どれも引かない（分析も出ないため）。
 */
export async function getTopicAnalysisContext(
  target: InterviewTarget
): Promise<TopicAnalysisContext | null> {
  const subject = await getTopicAnalysisSubject(target);
  if (!subject) return null;

  const { interviewConfig } = subject;
  if (!interviewConfig) {
    return {
      ...subject,
      analysis: null,
      publicOpinionCount: 0,
      summaryHref: null,
    };
  }

  const [analysis, publicOpinionCount, summaryHref] = await Promise.all([
    getPublicTopicAnalysisByInterviewConfigId(interviewConfig.id),
    countPublicOpinionsByInterviewConfigId(interviewConfig.id),
    getVoiceSummaryHref(interviewConfig.slug),
  ]);

  return { ...subject, analysis, publicOpinionCount, summaryHref };
}
