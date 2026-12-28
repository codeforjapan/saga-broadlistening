import { describe, expect, it } from "vitest";
import { parseMessageContent, toReportViewData } from "./message-utils";

describe("toReportViewData", () => {
  it("回答者に見せる本文だけを取り出す", () => {
    const report = { final_text: "この施策に賛成です。", summary: "賛成" };
    expect(toReportViewData(report)).toEqual({
      final_text: "この施策に賛成です。",
    });
  });

  it.each([
    null,
    undefined,
    {},
    { final_text: null },
    { final_text: "" },
  ])("%o のように見せる本文が無ければ null を返す", (report) => {
    expect(toReportViewData(report)).toBeNull();
  });
});

describe("parseMessageContent", () => {
  it("有効なJSONメッセージをパースする", () => {
    const content = JSON.stringify({
      text: "こんにちは",
      question_id: "q1",
      quick_replies: ["はい", "いいえ"],
      topic_title: "経済施策",
    });
    const result = parseMessageContent(content);
    expect(result).toEqual({
      text: "こんにちは",
      report: null,
      quickReplies: ["はい", "いいえ"],
      questionId: "q1",
      topicTitle: "経済施策",
    });
  });

  it("JSONでない文字列はそのままテキストとして返す", () => {
    const result = parseMessageContent("普通のテキスト");
    expect(result).toEqual({
      text: "普通のテキスト",
      report: null,
      quickReplies: [],
      questionId: null,
      topicTitle: null,
    });
  });

  it("不正なJSONはフォールバックする", () => {
    const result = parseMessageContent("{invalid json}");
    expect(result).toEqual({
      text: "{invalid json}",
      report: null,
      quickReplies: [],
      questionId: null,
      topicTitle: null,
    });
  });

  it("textプロパティがないJSONオブジェクトはフォールバックする", () => {
    const content = JSON.stringify({ foo: "bar" });
    const result = parseMessageContent(content);
    expect(result).toEqual({
      text: content,
      report: null,
      quickReplies: [],
      questionId: null,
      topicTitle: null,
    });
  });

  it("reportがある場合は、回答者に見せる本文だけを返す", () => {
    const content = JSON.stringify({
      text: "レポートです",
      report: {
        final_text: "本文テスト",
        summary: "要約テスト",
        role_title: "市民",
        opinions: [{ title: "意見", content: "内容" }],
        content_richness: { total: 80, clarity: 70 },
      },
    });
    const result = parseMessageContent(content);
    expect(result.report).toEqual({ final_text: "本文テスト" });
    expect(result.text).toBe("レポートです");
  });

  it("reportが無効（全てnull/空）ならnullを返す", () => {
    const content = JSON.stringify({
      text: "テスト",
      report: {
        summary: null,
        role_description: null,
        role_title: null,
        opinions: [],
      },
    });
    const result = parseMessageContent(content);
    expect(result.report).toBeNull();
  });

  it("final_text が無い旧メッセージは、見出しを本文として返す", () => {
    const content = JSON.stringify({
      text: "テスト",
      report: {
        summary: "見出し",
        role_description: null,
        role_title: null,
        opinions: [],
      },
    });
    const result = parseMessageContent(content);
    expect(result.report?.final_text).toBe("見出し");
  });

  it("questionIdフィールド（キャメルケース）も後方互換で対応する", () => {
    const content = JSON.stringify({
      text: "テスト",
      questionId: "q-camel",
    });
    const result = parseMessageContent(content);
    expect(result.questionId).toBe("q-camel");
  });

  it("question_idとquestionIdの両方がある場合はquestion_idを優先する", () => {
    const content = JSON.stringify({
      text: "テスト",
      question_id: "q-snake",
      questionId: "q-camel",
    });
    const result = parseMessageContent(content);
    expect(result.questionId).toBe("q-snake");
  });

  it("question_idがなくてもquick_repliesが返される", () => {
    const content = JSON.stringify({
      text: "テスト",
      quick_replies: ["選択肢1", "選択肢2"],
    });
    const result = parseMessageContent(content);
    expect(result.quickReplies).toEqual(["選択肢1", "選択肢2"]);
    expect(result.questionId).toBeNull();
  });

  it("question_idがある場合もquick_repliesが返される", () => {
    const content = JSON.stringify({
      text: "テスト",
      question_id: "q1",
      quick_replies: ["選択肢1", "選択肢2"],
    });
    const result = parseMessageContent(content);
    expect(result.quickReplies).toEqual(["選択肢1", "選択肢2"]);
  });

  it("textがnullの場合は空文字列を返す", () => {
    const content = JSON.stringify({
      text: null,
      question_id: "q1",
    });
    const result = parseMessageContent(content);
    expect(result.text).toBe("");
  });

  it("topic_titleが空文字の場合はnullを返す", () => {
    const content = JSON.stringify({
      text: "テスト",
      topic_title: "",
    });
    const result = parseMessageContent(content);
    expect(result.topicTitle).toBeNull();
  });
});
