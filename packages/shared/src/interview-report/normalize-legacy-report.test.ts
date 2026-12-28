import { describe, expect, it } from "vitest";
import { normalizeLegacyReport } from "./normalize-legacy-report";

describe("normalizeLegacyReport", () => {
  it("本文（final_text）と見出し（summary）がそろっていれば、どちらもそのまま残す", () => {
    expect(
      normalizeLegacyReport({ summary: "見出し", final_text: "本文" })
    ).toEqual({ summary: "見出し", final_text: "本文" });
  });

  it.each([undefined, null, ""])("本文が %o なら、見出しを本文にする", (final_text) => {
    expect(normalizeLegacyReport({ summary: "見出し", final_text })).toEqual({
      summary: "見出し",
      final_text: "見出し",
    });
  });

  it.each([undefined, null, ""])("見出しが %o なら、本文を見出しにする", (summary) => {
    expect(normalizeLegacyReport({ summary, final_text: "本文" })).toEqual({
      summary: "本文",
      final_text: "本文",
    });
  });

  it("本文も見出しも無ければ、空のまま（抽出の検証で弾かれる）", () => {
    expect(normalizeLegacyReport({ summary: null, final_text: null })).toEqual({
      summary: null,
      final_text: null,
    });
  });

  it("opinions に無い新しい項目を null で補い、ある項目は残す", () => {
    expect(
      normalizeLegacyReport({
        summary: "見出し",
        final_text: "本文",
        opinions: [{ title: "t", content: "c", richness: 50 }],
      })
    ).toEqual({
      summary: "見出し",
      final_text: "本文",
      opinions: [
        {
          title: "t",
          content: "c",
          contextual_quote: null,
          richness: 50,
          concern: null,
          proposal: null,
          reasoning_types: null,
        },
      ],
    });
  });

  it("オブジェクトでなければ、そのまま返す", () => {
    expect(normalizeLegacyReport(null)).toBeNull();
    expect(normalizeLegacyReport("x")).toBe("x");
  });
});
