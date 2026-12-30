import { describe, expect, it } from "vitest";
import {
  buildOpinionsMetadata,
  buildTopicDetailMetadata,
} from "./topic-analysis-metadata";

const shareImageUrl = "https://web.example.com/ogp.jpg";

describe("buildTopicDetailMetadata", () => {
  it("トピック名と説明をタイトル・説明に使う", () => {
    const metadata = buildTopicDetailMetadata({
      subjectName: "まちの未来について",
      canonical: "/interviews/machi/topics/topic-1",
      shareImageUrl,
      topic: {
        title: "駅前のにぎわい",
        description: "空き店舗の活用を求める声",
      },
    });

    expect(metadata.title).toBe("駅前のにぎわい - まちの未来について");
    expect(metadata.description).toBe("空き店舗の活用を求める声");
    expect(metadata.openGraph).toMatchObject({ type: "article" });
  });

  it("トピックが無ければ総称のタイトルにフォールバックする", () => {
    const metadata = buildTopicDetailMetadata({
      subjectName: "まちの未来について",
      canonical: "/interviews/machi/topics/topic-1",
      shareImageUrl,
      topic: null,
    });

    expect(metadata.title).toBe("トピック詳細 - まちの未来について");
    expect(metadata.description).toBe(
      "まちの未来についてに寄せられた意見トピックの詳細"
    );
  });

  it("説明が空のトピックは総称の説明にフォールバックする", () => {
    const metadata = buildTopicDetailMetadata({
      subjectName: "子育て支援策",
      canonical: "/bills/policy-1/topics/topic-1",
      shareImageUrl,
      topic: { title: "保育の受け入れ枠", description: null },
    });

    expect(metadata.description).toBe(
      "子育て支援策に寄せられた意見トピックの詳細"
    );
  });
});

describe("buildOpinionsMetadata", () => {
  it("対象名をタイトルと説明に入れる", () => {
    const metadata = buildOpinionsMetadata({
      subjectName: "まちの未来について",
      canonical: "/interviews/machi/opinions",
    });

    expect(metadata.title).toBe(
      "AIインタビューの回答一覧 - まちの未来について"
    );
    expect(metadata.description).toBe(
      "まちの未来についてに寄せられたAIインタビューの回答一覧"
    );
    expect(metadata.alternates?.canonical).toBe("/interviews/machi/opinions");
  });
});
