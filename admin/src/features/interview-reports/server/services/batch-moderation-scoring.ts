import "server-only";

import { getAiModel } from "@mirai-gikai/shared/ai/registry";
import { buildModerationPrompt } from "@mirai-gikai/shared/moderation/build-prompt";
import {
  type ModerationResult,
  moderationResultSchema,
} from "@mirai-gikai/shared/moderation/schemas";
import { generateObject } from "ai";
import {
  findInterviewMessagesBySessionId,
  findReportForModerationScoringById,
  updateModerationScore,
} from "../repositories/interview-report-repository";

export type BatchModerationResult = {
  total: number;
  processed: number;
  failed: number;
};

/** モデレーション評価の LLM 呼び出し。テストでは Fake に差し替える */
export type ScoreModerationFn = (prompt: {
  system: string;
  user: string;
}) => Promise<ModerationResult>;

export type ModerationScoringDeps = { score?: ScoreModerationFn };

const defaultScoreModeration: ScoreModerationFn = async ({ system, user }) => {
  const { object } = await generateObject({
    ...getAiModel("moderation"),
    schema: moderationResultSchema,
    system,
    messages: [{ role: "user", content: user }],
  });
  return object;
};

const MODERATION_MAX_CONCURRENCY = 20;

/**
 * 単一レポートに対してモデレーション評価を実行する
 *
 * sessionId は report.interview_session_id から取得し、
 * クライアントからの入力には依存しない。
 */
export async function runSingleModerationScoring(
  reportId: string,
  deps: ModerationScoringDeps = {}
): Promise<{ score: number }> {
  const report = await findReportForModerationScoringById(reportId);

  if (!report) {
    throw new Error(`Report not found: ${reportId}`);
  }

  const messages = await findInterviewMessagesBySessionId(
    report.interview_session_id
  );

  const { system, user } = buildModerationPrompt({
    finalText: report.final_text,
    summary: report.summary,
    opinions: [...report.opinion_segments]
      .sort((a, b) => a.opinion_index - b.opinion_index)
      .map((segment) => ({ title: segment.title, content: segment.content })),
    roleDescription: report.role_description,
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
  });

  const object = await (deps.score ?? defaultScoreModeration)({
    system,
    user,
  });

  await updateModerationScore(reportId, {
    score: object.score,
    reasoning: object.reasoning,
  });

  console.log(`[SingleModeration] report=${reportId} score=${object.score}`);

  return { score: object.score };
}

/**
 * 指定されたレポートIDリストに対してモデレーション評価を並列実行する
 *
 * MODERATION_MAX_CONCURRENCY 件ずつ並列処理し、全件完了後に結果を返す。
 */
export async function runBatchModerationScoringChunk(
  reportIds: string[],
  deps: ModerationScoringDeps = {}
): Promise<BatchModerationResult> {
  const result: BatchModerationResult = {
    total: reportIds.length,
    processed: 0,
    failed: 0,
  };

  for (let i = 0; i < reportIds.length; i += MODERATION_MAX_CONCURRENCY) {
    const concurrent = reportIds.slice(i, i + MODERATION_MAX_CONCURRENCY);
    const results = await Promise.allSettled(
      concurrent.map((id) => runSingleModerationScoring(id, deps))
    );

    for (const r of results) {
      if (r.status === "fulfilled") {
        result.processed++;
      } else {
        result.failed++;
        console.error("[BatchModeration] Failed:", r.reason);
      }
    }
  }

  console.log(
    `[BatchModeration] Chunk complete: total=${result.total} processed=${result.processed} failed=${result.failed}`
  );

  return result;
}
