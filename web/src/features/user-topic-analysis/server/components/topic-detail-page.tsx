import "server-only";

import { VOICE_SUMMARY_NAME } from "@mirai-gikai/branding/site";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KikasetePageLayout } from "@/components/layouts/kikasete-page-layout";
import { Button } from "@/components/ui/button";
import type { InterviewTarget } from "@/features/interview-config/shared/types/interview-target";
import { TopicOpinionList } from "../../client/components/topic-opinion-list";
import { getTopicDetailLink } from "../../shared/utils/topic-analysis-links";
import { getTopicAnalysisContext } from "../loaders/get-topic-analysis-context";
import { getTopicLocation } from "../loaders/get-topic-location";

function TopicNav({
  target,
  position,
  total,
  prevTopicId,
  nextTopicId,
}: {
  target: InterviewTarget;
  position: number;
  total: number;
  prevTopicId: string | null;
  nextTopicId: string | null;
}) {
  return (
    // 3カラムグリッドで中央の位置カウンタを常に中央寄せにする
    // （前後リンクの有無にかかわらず位置がぶれないようにする）。
    <nav
      aria-label="前後のトピック"
      className="mt-3.5 grid h-11 grid-cols-3 items-center text-sm font-bold md:mt-3"
    >
      {/* 先頭では「前のトピック」を非表示にする。 */}
      <div className="justify-self-start">
        {prevTopicId && (
          <Link
            href={getTopicDetailLink(target, prevTopicId) as Route}
            className="flex h-11 items-center gap-1 text-primary-accent hover:underline"
          >
            <ChevronLeft className="size-4 shrink-0" />
            前のトピック
          </Link>
        )}
      </div>

      <span className="justify-self-center text-muted-foreground">
        {position}/{total}
      </span>

      {/* 末尾では「次のトピック」を非表示にする。 */}
      <div className="justify-self-end">
        {nextTopicId && (
          <Link
            href={getTopicDetailLink(target, nextTopicId) as Route}
            className="flex h-11 items-center gap-1 text-primary-accent hover:underline"
          >
            次のトピック
            <ChevronRight className="size-4 shrink-0" />
          </Link>
        )}
      </div>
    </nav>
  );
}

interface TopicDetailPageProps {
  /** 分析の起点。施策配下・テーマ配下のどちらから来たかでリンクが変わる */
  target: InterviewTarget;
  topicId: string;
}

export async function TopicDetailPage({
  target,
  topicId,
}: TopicDetailPageProps) {
  const [context, detail] = await Promise.all([
    getTopicAnalysisContext(target),
    getTopicLocation(target, topicId),
  ]);

  if (!context || !detail) {
    notFound();
  }

  const { topic, position, total, prevTopicId, nextTopicId } = detail;
  const { subject, summaryHref } = context;

  return (
    // まとめが公開されていなければ、施策のページへ戻る
    <KikasetePageLayout backHref={summaryHref ?? subject.href}>
      <h1 className="mt-3 text-[22px] font-bold leading-[1.4] md:text-[26px]">
        トピックに含まれる意見
      </h1>

      <TopicNav
        target={target}
        position={position}
        total={total}
        prevTopicId={prevTopicId}
        nextTopicId={nextTopicId}
      />

      <h2 className="mt-2 text-[21px] font-bold leading-normal md:text-2xl">
        {topic.title}
        <span className="ml-2 whitespace-nowrap text-xl text-primary-accent">
          {topic.opinion_count.toLocaleString("ja-JP")}
          <span className="ml-0.5 text-[13px]">件</span>
        </span>
      </h2>

      <TopicOpinionList
        // 前後のトピックへ移ったら、入力と開閉を最初の状態に戻す
        key={topic.id}
        opinions={topic.opinions.map(({ id, title, content, created_at }) => ({
          id,
          title,
          content,
          created_at,
        }))}
      />

      {summaryHref && (
        <Button
          asChild
          variant="outline"
          className="mt-10 w-full border-2 border-decor text-base text-primary-accent"
        >
          <Link href={summaryHref as Route}>
            {VOICE_SUMMARY_NAME.main}に戻る
          </Link>
        </Button>
      )}
    </KikasetePageLayout>
  );
}
