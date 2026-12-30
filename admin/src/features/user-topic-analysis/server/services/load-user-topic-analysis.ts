import "server-only";

import {
  findVersionStatus,
  getLeafTopicsWithOpinions,
  listVersionsByInterviewConfig,
} from "@mirai-gikai/topic-analysis-core/repository";
import { sortTopicsByOpinionCount } from "../../shared/utils/sort-topics-by-opinion-count";

/**
 * テーマのバージョン一覧と、最新の完了版の葉トピック（意見数の降順）を返す。
 *
 * 大トピックは意見を直接持たないので、階層UIを持たない画面では葉だけを出す。
 * 混ぜると「0件」の空カードが削除ボタン付きで並び、親を削除すると
 * ON DELETE CASCADE で配下の中トピックごと消える。
 */
export async function loadUserTopicAnalysis(interviewConfigId: string) {
  const versions = await listVersionsByInterviewConfig(interviewConfigId);
  const latestCompleted =
    versions.find((v) => v.status === "completed") ?? null;
  const topics = latestCompleted
    ? sortTopicsByOpinionCount(
        await getLeafTopicsWithOpinions(latestCompleted.id)
      )
    : [];
  return { versions, latestCompleted, topics };
}

/** 指定 version の状態と葉トピック（意見数の降順）。存在しなければ null。 */
export async function loadUserTopicAnalysisVersion(versionId: string) {
  const [version, leafTopics] = await Promise.all([
    findVersionStatus(versionId),
    getLeafTopicsWithOpinions(versionId),
  ]);
  if (!version) return null;
  return { version, topics: sortTopicsByOpinionCount(leafTopics) };
}
