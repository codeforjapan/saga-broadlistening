import { VOICE_SUMMARY_LABEL } from "@mirai-gikai/branding/site";
import type { Metadata } from "next";
import { buildShareMetadata } from "@/features/user-topic-analysis/shared/utils/topic-analysis-metadata";

/** まとめページのメタデータ（タイトル「みんなの声 まとめ：若者支援」、説明は冒頭の段落） */
export function buildVoiceSummaryMetadata(params: {
  subjectName: string | null;
  lead: string | null;
  canonical: string;
  shareImageUrl: string;
}): Metadata {
  const title = params.subjectName
    ? `${VOICE_SUMMARY_LABEL}：${params.subjectName}`
    : VOICE_SUMMARY_LABEL;
  const description =
    params.lead ?? `寄せられたご意見をAIが整理した${VOICE_SUMMARY_LABEL}`;
  return {
    title,
    description,
    alternates: { canonical: params.canonical },
    ...buildShareMetadata(title, description, params.shareImageUrl, "article"),
  };
}
