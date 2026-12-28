import { describe, expect, it } from "vitest";
import { describePublicScope, resolveKikaseteEntry } from "./kikasete-entry";

describe("resolveKikaseteEntry", () => {
  it("セッションがなければ未回答", () => {
    expect(resolveKikaseteEntry(null)).toEqual({ kind: "new" });
  });

  it("進行中のセッションがあれば中断後", () => {
    expect(
      resolveKikaseteEntry({ id: "s1", status: "active", reportId: null })
    ).toEqual({ kind: "paused", sessionId: "s1" });
  });

  it("完了していて意見があれば2回目以降", () => {
    expect(
      resolveKikaseteEntry({ id: "s1", status: "completed", reportId: "r1" })
    ).toEqual({ kind: "answered", reportId: "r1" });
  });

  it("完了していても意見がなければ、見る先がないので未回答と同じ", () => {
    expect(
      resolveKikaseteEntry({ id: "s1", status: "completed", reportId: null })
    ).toEqual({ kind: "new" });
  });
});

describe("describePublicScope", () => {
  it("会話の原文を公開しないテーマでは、まとめのみと伝える", () => {
    expect(describePublicScope(false)).toBe(
      "公開は、あなたが確認した「声のまとめ」のみです"
    );
  });

  it("会話の原文も公開するテーマでは、原文が載ることを伝える", () => {
    const text = describePublicScope(true);
    expect(text).toContain("会話の原文");
    expect(text).not.toContain("のみ");
  });
});
