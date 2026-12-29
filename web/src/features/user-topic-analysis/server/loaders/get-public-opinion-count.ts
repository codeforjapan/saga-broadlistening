import "server-only";

import type { InterviewTarget } from "@/features/interview-config/shared/types/interview-target";
import { countPublicOpinionsByInterviewConfigId } from "@/features/interview-report/server/repositories/interview-report-repository";
import { getTopicAnalysisSubject } from "./get-topic-analysis-subject";

/** 公開意見の件数。件数の表示と、回答一覧や意見の詳細へリンクしてよいかの判定に使う */
export async function getPublicOpinionCount(
  target: InterviewTarget
): Promise<number> {
  const subject = await getTopicAnalysisSubject(target);
  return subject?.interviewConfig
    ? countPublicOpinionsByInterviewConfigId(subject.interviewConfig.id)
    : 0;
}
