import "server-only";

import {
  deleteTopic,
  findVersionStatus,
  getTopicsWithOpinions,
  setVersionPublished,
} from "@mirai-gikai/topic-analysis-core/repository";
import { checkDeletableLeafTopic } from "../../shared/utils/sort-topics-by-opinion-count";
import { revalidateAnalysisViews } from "./revalidate-analysis-views";

export type ManageResult = { ok: true } | { ok: false; error: string };

export type ManageDeps = {
  /** 管理画面・web の表示を更新する。テストでは差し替える。 */
  revalidate?: (interviewConfigId: string) => Promise<void>;
};

/**
 * version の公開／非公開を切り替える。完了した version だけが対象
 * （UI も completed のときだけ切り替えを出している）。
 */
export async function setUserTopicAnalysisPublished(
  versionId: string,
  published: boolean,
  { revalidate = revalidateAnalysisViews }: ManageDeps = {}
): Promise<ManageResult> {
  const version = await findVersionStatus(versionId);
  if (!version) return { ok: false, error: "version が見つかりません" };
  if (version.status !== "completed") {
    return {
      ok: false,
      error: `完了していない version は公開・非公開を切り替えられません（状態: ${version.status}）`,
    };
  }
  await setVersionPublished(versionId, published);
  await revalidate(version.interview_config_id);
  return { ok: true };
}

/** 葉トピックを削除する。子トピックを持つ大トピックは配下ごと消えるため拒否する。 */
export async function deleteUserTopicIfLeaf(
  topicId: string,
  versionId: string,
  { revalidate = revalidateAnalysisViews }: ManageDeps = {}
): Promise<ManageResult> {
  const [version, topics] = await Promise.all([
    findVersionStatus(versionId),
    getTopicsWithOpinions(versionId),
  ]);
  if (!version) return { ok: false, error: "version が見つかりません" };

  const check = checkDeletableLeafTopic(topics, topicId);
  if (check === "not_found") {
    return { ok: false, error: "トピックが見つかりません" };
  }
  if (check === "has_children") {
    return {
      ok: false,
      error:
        "子トピックを持つ大トピックは削除できません（配下のトピックごと消えるため）",
    };
  }
  await deleteTopic(topicId, versionId);
  await revalidate(version.interview_config_id);
  return { ok: true };
}
