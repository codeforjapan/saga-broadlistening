import "server-only";

import {
  VOICE_SUMMARY_LABEL,
  VOICE_SUMMARY_NAME,
} from "@mirai-gikai/branding/site";
import { Undo2 } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KikasetePageLayout } from "@/components/layouts/kikasete-page-layout";
import { Button } from "@/components/ui/button";
import { getResultsInterviewConfigBySlug } from "@/features/interview-config/server/loaders/get-interview-config-by-slug";
import { resolveThemeShareImageUrl } from "@/features/interview-config/shared/utils/interview-share-image";
import { getPublicTopicAnalysisByInterviewConfigId } from "@/features/user-topic-analysis/server/loaders/get-public-topic-analysis";
import { getThemeTopicSubject } from "@/features/user-topic-analysis/server/loaders/get-topic-analysis-subject";
import { routes } from "@/lib/routes";
import { formatDate } from "@/lib/utils/date";
import { getOrigin } from "@/lib/utils/url";
import { ShareSummaryButton } from "../../client/components/share-summary-button";
import { getPublishedVoiceSummary } from "../loaders/get-published-voice-summary";
import { SourceTopics } from "./source-topics";

/** 公開中のまとめがないテーマでは 404 にする（ページとメタデータで共通） */
export async function loadVoiceSummaryPage(slug: string) {
  const theme = await getResultsInterviewConfigBySlug(slug);
  if (!theme) return null;
  const [summary, subject] = await Promise.all([
    getPublishedVoiceSummary(theme.config.id),
    getThemeTopicSubject(theme),
  ]);
  if (!summary) return null;
  return { config: theme.config, subject, summary };
}

/**
 * みんなの声のまとめ（/interviews/[slug]/summary、#161・#343）。
 * admin で公開した Markdown を描画し、その下に、もとになったトピックを並べる。
 */
export async function VoiceSummaryPage({ slug }: { slug: string }) {
  const loaded = await loadVoiceSummaryPage(slug);
  if (!loaded) {
    notFound();
  }
  const { config, subject, summary } = loaded;
  const [analysis, siteOrigin] = await Promise.all([
    getPublicTopicAnalysisByInterviewConfigId(config.id),
    getOrigin(),
  ]);

  return (
    <KikasetePageLayout backHref={subject.href}>
      <h1 className="mt-4 font-bold leading-[1.4]">
        <span className="block text-[30px] md:text-[38px]">
          {VOICE_SUMMARY_NAME.main}
        </span>
        <span className="block text-[19px] md:text-[22px]">
          {VOICE_SUMMARY_NAME.sub}
        </span>
      </h1>
      {summary.publishedAt && (
        <p className="mt-2 text-[13px] text-muted-foreground">
          {formatDate(summary.publishedAt)}更新
        </p>
      )}

      <p className="mt-5.5 text-sm font-bold text-primary-accent md:mt-6 md:text-[15px]">
        {subject.name}
      </p>
      <p className="mt-1 flex flex-wrap gap-x-7 md:gap-x-10">
        <CountWithUnit count={summary.sourceTopicCount} unit="トピック" />
        <CountWithUnit count={summary.sourceOpinionCount} unit="件の意見" />
      </p>
      <p className="mt-1 text-[13px] leading-[1.7] text-muted-foreground">
        寄せられた声をAIが整理したものです。
        <strong className="text-foreground">
          佐賀市の方針・決定ではありません。
        </strong>
      </p>

      <article
        className="voice-summary-content mt-7 md:mt-8"
        // 公開時に記法を検証し、描画でも8記法のタグだけを残した HTML
        dangerouslySetInnerHTML={{ __html: summary.html }}
      />

      {/* まとめを作ったときの記録は10件までなので、公開中の分析から全件を出す */}
      <SourceTopics slug={slug} topics={analysis?.topics ?? []} />

      <div className="mt-10 flex flex-col gap-3">
        <Button asChild variant="outline" className="w-full text-base">
          <Link href={routes.home() as Route}>
            <Undo2 className="size-5" aria-hidden="true" />
            TOPに戻る
          </Link>
        </Button>
        <ShareSummaryButton
          title={`${VOICE_SUMMARY_LABEL}：${subject.name}`}
          shareUrl={`${siteOrigin}${routes.interviewThemeSummary(slug)}`}
          // メタデータの og:image と同じ（テーマのサムネイル、なければサイト共通）
          ogImageUrl={resolveThemeShareImageUrl(
            config.thumbnail_url,
            siteOrigin
          )}
          question={summary.question}
        />
      </div>
    </KikasetePageLayout>
  );
}

/** 「12 トピック」のように、数字だけを大きく出す */
function CountWithUnit({ count, unit }: { count: number; unit: string }) {
  return (
    <span className="text-[13px] font-bold md:text-sm">
      <span className="mr-2 text-[40px] leading-[1.2] text-primary-accent md:text-[48px]">
        {count.toLocaleString("ja-JP")}
      </span>
      {unit}
    </span>
  );
}
