import "server-only";

import { ArrowRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { ShowAllDisclosure } from "@/components/ui/show-all-disclosure";
import type { PublicTopic } from "@/features/user-topic-analysis/shared/types";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

/** はじめから見せるトピックの件数。残りはボタンで開く */
const INITIAL_TOPIC_COUNT = 3;

interface SourceTopicsProps {
  slug: string;
  /** 公開中のトピック（件数の多い順） */
  topics: PublicTopic[];
}

/** まとめの下に出す「もとになったトピック」。トピックがなければ何も出さない */
export function SourceTopics({ slug, topics }: SourceTopicsProps) {
  if (topics.length === 0) return null;
  const restTopics = topics.slice(INITIAL_TOPIC_COUNT);

  return (
    <section>
      <hr className="mx-auto mt-12 w-[60%] border-decor" />
      <h2 className="mt-8 mb-3.5 text-xl font-bold leading-normal text-primary-accent md:text-[22px]">
        もとになったトピック
      </h2>
      <TopicCards slug={slug} topics={topics.slice(0, INITIAL_TOPIC_COUNT)} />
      {restTopics.length > 0 && (
        <ShowAllDisclosure
          openLabel={`${topics.length.toLocaleString("ja-JP")}トピックすべて見る`}
          closeLabel="トピックを閉じる"
        >
          <TopicCards slug={slug} topics={restTopics} className="mt-3" />
        </ShowAllDisclosure>
      )}
    </section>
  );
}

function TopicCards({
  slug,
  topics,
  className,
}: SourceTopicsProps & { className?: string }) {
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {topics.map((topic) => (
        <li key={topic.id}>
          <Link
            href={routes.interviewThemeTopicDetail(slug, topic.id) as Route}
            className="flex items-center justify-between gap-3 rounded-[12px] border-[1.5px] border-decor px-4 pt-3.5 pb-3 hover:bg-secondary"
          >
            <span className="text-[15px] font-bold leading-normal">
              {topic.title}
              <span className="mt-0.5 block text-xs text-primary-accent">
                <span className="mr-0.5 text-[22px] leading-[1.4]">
                  {topic.opinion_count.toLocaleString("ja-JP")}
                </span>
                件
              </span>
            </span>
            <ArrowRight
              className="size-4.5 shrink-0 text-decor"
              aria-hidden="true"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
