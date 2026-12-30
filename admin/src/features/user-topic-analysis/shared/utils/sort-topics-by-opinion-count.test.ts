import { describe, expect, it } from "vitest";
import {
  checkDeletableLeafTopic,
  sortTopicsByOpinionCount,
} from "./sort-topics-by-opinion-count";

describe("sortTopicsByOpinionCount", () => {
  it("意見数の降順に並べ、同数は元の順序を保つ", () => {
    const topics = [
      { id: "a", topic_opinion: [1] },
      { id: "b", topic_opinion: [1, 2, 3] },
      { id: "c", topic_opinion: [1] },
      { id: "d", topic_opinion: null },
    ];
    expect(sortTopicsByOpinionCount(topics).map((t) => t.id)).toEqual([
      "b",
      "a",
      "c",
      "d",
    ]);
  });

  it("元の配列を変更しない", () => {
    const topics = [{ topic_opinion: [] }, { topic_opinion: [1] }];
    sortTopicsByOpinionCount(topics);
    expect(topics[0].topic_opinion).toEqual([]);
  });
});

describe("checkDeletableLeafTopic", () => {
  const topics = [
    { id: "parent", parent_topic_id: null },
    { id: "child", parent_topic_id: "parent" },
    { id: "alone", parent_topic_id: null },
  ];

  it("子を持たないトピックは削除できる", () => {
    expect(checkDeletableLeafTopic(topics, "child")).toBe("ok");
    expect(checkDeletableLeafTopic(topics, "alone")).toBe("ok");
  });

  it("子を持つトピックは拒否する", () => {
    expect(checkDeletableLeafTopic(topics, "parent")).toBe("has_children");
  });

  it("存在しないトピックは not_found", () => {
    expect(checkDeletableLeafTopic(topics, "x")).toBe("not_found");
  });
});
