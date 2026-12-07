import "server-only";

import { getAiModel } from "@mirai-gikai/shared/ai/registry";
import { buildContentRichnessPrompt } from "@mirai-gikai/shared/content-richness/build-prompt";
import {
  type ContentRichnessResult,
  contentRichnessResultSchema,
} from "@mirai-gikai/shared/content-richness/schemas";
import { generateObject } from "ai";
import {
  findInterviewMessagesBySessionId,
  findReportForModerationScoringById,
  updateContentRichness,
} from "../repositories/interview-report-repository";

/** 情報充実度評価の LLM 呼び出し。テストでは Fake に差し替える */
export type ScoreContentRichnessFn = (prompt: {
  system: string;
  user: string;
}) => Promise<ContentRichnessResult>;

export type ContentRichnessScoringDeps = { score?: ScoreContentRichnessFn };

const defaultScoreContentRichness: ScoreContentRichnessFn = async ({
  system,
  user,
}) => {
  const { object } = await generateObject({
    ...getAiModel("contentRichness"),
    schema: contentRichnessResultSchema,
    system,
    messages: [{ role: "user", content: user }],
  });
  return object;
};

/**
 * 単一レポートに対して情報充実度の再評価を実行する
 */
export async function runSingleContentRichnessScoring(
  reportId: string,
  deps: ContentRichnessScoringDeps = {}
): Promise<{ total: number }> {
  const report = await findReportForModerationScoringById(reportId);

  if (!report) {
    throw new Error(`Report not found: ${reportId}`);
  }

  const messages = await findInterviewMessagesBySessionId(
    report.interview_session_id
  );

  const { system, user } = buildContentRichnessPrompt({
    summary: report.summary,
    opinions: [...report.opinion_segments]
      .sort((a, b) => a.opinion_index - b.opinion_index)
      .map((segment) => ({ title: segment.title, content: segment.content })),
    roleDescription: report.role_description,
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
  });

  const object = await (deps.score ?? defaultScoreContentRichness)({
    system,
    user,
  });

  await updateContentRichness(reportId, object);

  console.log(
    `[SingleContentRichness] report=${reportId} total=${object.total}`
  );

  return { total: object.total };
}
