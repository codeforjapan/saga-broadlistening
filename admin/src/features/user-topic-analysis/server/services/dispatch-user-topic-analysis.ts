import "server-only";

import { getAiModel } from "@mirai-gikai/shared/ai/registry";
import { PROMPT_VERSION } from "@mirai-gikai/topic-analysis-core/constants";
import {
  createVersion,
  findActiveVersionByInterviewConfig,
  isStaleActiveVersion,
  updateVersionStatus,
} from "@mirai-gikai/topic-analysis-core/repository";
import { executeTopicAnalysisJob } from "@/lib/topic-analysis-batch";

export type TopicAnalysisStrategy = "full" | "incremental";

export type ExecuteTopicAnalysisJob = (
  args: string[]
) => Promise<{ jobId: string }>;

export type DispatchDeps = {
  executeJob?: ExecuteTopicAnalysisJob;
};

export type DispatchUserTopicAnalysisResult =
  | { kind: "started"; versionId: string }
  | { kind: "skipped"; versionId?: string }
  | { kind: "trigger_failed"; versionId: string; message: string };

/**
 * ユーザー向けトピック分析を手動実行する（version 作成 → AWS Batch ジョブ起動）。
 * 実行中の version があればスキップし、ジョブ起動に失敗したら version を failed にする。
 */
export async function dispatchUserTopicAnalysis(
  {
    interviewConfigId,
    strategy,
  }: { interviewConfigId: string; strategy: TopicAnalysisStrategy },
  { executeJob = executeTopicAnalysisJob }: DispatchDeps = {}
): Promise<DispatchUserTopicAnalysisResult> {
  // 二重起動防止（§5.3）: running/pending があればスキップ。
  // ただし Batch ジョブが worker 到達前に死んだ等で失効した行は failed に倒し、
  // 再実行をブロックし続けないようにする（pending/running のままの残骸を自己回復）。
  const active = await findActiveVersionByInterviewConfig(interviewConfigId);
  if (active) {
    if (isStaleActiveVersion(active, Date.now())) {
      await updateVersionStatus(
        active.id,
        "failed",
        "stale: execution did not start or did not complete in time"
      );
    } else {
      return { kind: "skipped", versionId: active.id };
    }
  }

  // 事前チェックは TOCTOU で破れるため、createVersion は
  // one_active_version_per_interview_config の一意制約に弾かれたら null を返す。
  // 同時実行で負けた側はここでスキップ扱いにする（原子的ガード）。
  const version = await createVersion({
    interviewConfigId,
    trigger: "manual",
    model: getAiModel("topicAnalysis").modelId,
    promptVersion: PROMPT_VERSION,
  });
  if (!version) {
    return { kind: "skipped" };
  }

  try {
    await executeJob([
      "--mode=analyze",
      `--interview-config-id=${interviewConfigId}`,
      `--version-id=${version.id}`,
      `--strategy=${strategy}`,
    ]);
  } catch (triggerError) {
    // ジョブ起動に失敗した場合は version を failed にして残骸（pending のまま）を防ぐ。
    const message =
      triggerError instanceof Error ? triggerError.message : "trigger failed";
    await updateVersionStatus(version.id, "failed", message);
    console.error("[UserTopicAnalysis] Failed to trigger job:", triggerError);
    return { kind: "trigger_failed", versionId: version.id, message };
  }

  return { kind: "started", versionId: version.id };
}
