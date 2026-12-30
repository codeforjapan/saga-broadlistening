import "server-only";

import { executeTopicAnalysisJob } from "@/lib/topic-analysis-batch";
import type {
  DispatchDeps,
  TopicAnalysisStrategy,
} from "./dispatch-user-topic-analysis";

/**
 * 全テーマのトピック分析を手動実行する。
 * version は worker 側でテーマごとに作成するため、ここでは AWS Batch ジョブを起動するだけ。
 * 起動に失敗したら例外を投げる。
 */
export async function dispatchAllUserTopicAnalysis(
  { strategy }: { strategy: TopicAnalysisStrategy },
  { executeJob = executeTopicAnalysisJob }: DispatchDeps = {}
): Promise<void> {
  await executeJob(["--mode=analyze-all", `--strategy=${strategy}`]);
}
