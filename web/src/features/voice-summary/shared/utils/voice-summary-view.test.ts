import { VOICE_SUMMARY_LABEL } from "@mirai-gikai/branding/site";
import { describe, expect, it } from "vitest";
import { buildVoiceSummaryMetadata } from "./voice-summary-view";

describe("buildVoiceSummaryMetadata", () => {
  const base = {
    canonical: "/interviews/wakamono-shien/summary",
    shareImageUrl: "https://example.com/theme.jpg",
  };

  it("タイトルは「（まとめの呼び名）：〇〇」、説明は冒頭の段落", () => {
    const metadata = buildVoiceSummaryMetadata({
      ...base,
      subjectName: "若者支援",
      lead: "冒頭の段落",
    });
    expect(metadata.title).toBe(`${VOICE_SUMMARY_LABEL}：若者支援`);
    expect(metadata.description).toBe("冒頭の段落");
    expect(metadata.alternates).toEqual({ canonical: base.canonical });
  });

  it("OGP と X のカードに、まとめのタイトルと共有画像を入れる", () => {
    const metadata = buildVoiceSummaryMetadata({
      ...base,
      subjectName: "若者支援",
      lead: "冒頭の段落",
    });
    expect(metadata.openGraph).toMatchObject({
      title: `${VOICE_SUMMARY_LABEL}：若者支援`,
      description: "冒頭の段落",
      images: [{ url: base.shareImageUrl }],
    });
    expect(metadata.twitter).toMatchObject({
      title: `${VOICE_SUMMARY_LABEL}：若者支援`,
      images: [base.shareImageUrl],
    });
  });

  it("対象も冒頭の段落もなければ、汎用のタイトルと説明", () => {
    const metadata = buildVoiceSummaryMetadata({
      ...base,
      subjectName: null,
      lead: null,
    });
    expect(metadata.title).toBe(VOICE_SUMMARY_LABEL);
    expect(metadata.description).toBeTruthy();
  });
});
