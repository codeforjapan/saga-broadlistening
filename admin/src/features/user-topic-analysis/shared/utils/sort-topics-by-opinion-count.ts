/**
 * トピックを意見数の多い順に並べ直す（元の配列は変更しない）。
 *
 * sort_order は「大トピック → 配下の中トピック」の深さ優先順なので、
 * 階層を持たないフラット表示では件数降順にする（公開側と同じ）。
 * 同数のときは元の順序を保つ。
 */
export function sortTopicsByOpinionCount<
  T extends { topic_opinion?: unknown[] | null },
>(topics: readonly T[]): T[] {
  return [...topics].sort(
    (a, b) => (b.topic_opinion?.length ?? 0) - (a.topic_opinion?.length ?? 0)
  );
}

/**
 * 削除してよい葉トピックかを判定する。
 * 親トピックを消すと子も ON DELETE CASCADE で消えるため、子を持つトピックは不可。
 */
export function checkDeletableLeafTopic(
  topics: readonly { id: string; parent_topic_id: string | null }[],
  topicId: string
): "ok" | "not_found" | "has_children" {
  if (!topics.some((t) => t.id === topicId)) return "not_found";
  if (topics.some((t) => t.parent_topic_id === topicId)) return "has_children";
  return "ok";
}
