import { formatDateWithDots } from "@/lib/utils/date";
import type { PublicOpinion } from "../types";
import { splitByMatch } from "../utils/opinion-search";
import { PersonAvatar } from "./person-avatar";

/**
 * 意見カードに出す項目。
 * ブラウザに届くのもこれだけにする（属性・発言そのまま・会話の発言の ID は渡さない）
 */
export type OpinionCardData = Pick<
  PublicOpinion,
  "id" | "title" | "content" | "created_at"
>;

interface OpinionCardProps {
  opinion: OpinionCardData;
  /** 絞り込みの言葉。一致した部分に下地を付ける */
  query?: string;
}

/** トピック詳細の意見カード。本文は AI が整理した要約（content）で、発言そのままではない */
export function OpinionCard({ opinion, query = "" }: OpinionCardProps) {
  return (
    <article className="rounded-[14px] border border-border bg-background p-4">
      <div className="flex items-center gap-3">
        <PersonAvatar className="size-11" />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-normal">
            <Highlight text={opinion.title} query={query} />
          </h3>
          {opinion.created_at && (
            <p className="text-xs text-muted-foreground">
              {formatDateWithDots(opinion.created_at)}
            </p>
          )}
        </div>
      </div>
      <p className="mt-3 text-[15px] leading-[1.8]">
        <Highlight text={opinion.content} query={query} />
      </p>
    </article>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  return splitByMatch(text, query).map((part, index) =>
    part.isMatch ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: 文を分けた順のまま並べるだけで、並べ替えない
      <mark key={index} className="bg-decor/20 text-inherit">
        {part.text}
      </mark>
    ) : (
      part.text
    )
  );
}
