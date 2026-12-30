"use client";

import { Search, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ShowAllDisclosure } from "@/components/ui/show-all-disclosure";
import { cn } from "@/lib/utils";
import {
  OpinionCard,
  type OpinionCardData,
} from "../../shared/components/opinion-card";
import { filterOpinions } from "../../shared/utils/opinion-search";

/** はじめから見せる意見の件数。残りはボタンで開く */
const INITIAL_OPINION_COUNT = 5;

interface TopicOpinionListProps {
  opinions: OpinionCardData[];
}

/** トピックに含まれる意見の一覧と、言葉での絞り込み */
export function TopicOpinionList({ opinions }: TopicOpinionListProps) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const applyText = (value: string) => {
    setText(value);
    setQuery(value.trim());
  };

  const clear = () => {
    applyText("");
    // 押したボタンは消えるので、続けて入力できるように入力欄へ戻す
    inputRef.current?.focus();
  };

  const matched = filterOpinions(opinions, query);
  const restOpinions = opinions.slice(INITIAL_OPINION_COUNT);

  return (
    <>
      <search className="relative mt-5.5 block">
        <Search
          className="pointer-events-none absolute top-3.5 left-4 size-5 text-primary-accent"
          aria-hidden="true"
        />
        <Input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          aria-label="意見を言葉で絞り込む"
          placeholder="言葉で絞り込む（例：子育て）"
          value={text}
          onChange={(event) => {
            // かな漢字変換の途中の文字では絞り込まない（確定したときに onCompositionEnd で絞り込む）
            if ((event.nativeEvent as InputEvent).isComposing) {
              setText(event.target.value);
            } else {
              applyText(event.target.value);
            }
          }}
          onCompositionEnd={(event) => applyText(event.currentTarget.value)}
          className="h-12 rounded-[12px] border-[1.5px] border-decor pr-12 pl-11 shadow-none md:text-base [&::-webkit-search-cancel-button]:hidden"
        />
        {text && (
          <Button
            type="button"
            variant="ghost"
            aria-label="絞り込みを消す"
            onClick={clear}
            className="absolute top-0.5 right-0.5 size-11 text-muted-foreground"
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        )}
      </search>

      {/* ふりがなが中身を置き換えると、件数を書き換えられなくなるので外す */}
      <p
        role="status"
        data-no-ruby
        className={cn("text-sm font-bold", query && "mt-5.5")}
      >
        {query &&
          (matched.length > 0
            ? `「${query}」を含む意見 ${matched.length.toLocaleString("ja-JP")}件`
            : `「${query}」を含む意見はありません`)}
      </p>

      {query ? (
        matched.length > 0 ? (
          <OpinionCards opinions={matched} query={query} className="mt-3" />
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={clear}
            className="mt-4 h-12 w-full border-2 border-decor text-[15px] text-primary-accent"
          >
            絞り込みを消す
          </Button>
        )
      ) : (
        <>
          <OpinionCards
            opinions={opinions.slice(0, INITIAL_OPINION_COUNT)}
            className="mt-4"
          />
          {restOpinions.length > 0 && (
            <ShowAllDisclosure
              openLabel={`すべて見る（${opinions.length.toLocaleString("ja-JP")}件）`}
              closeLabel="閉じる"
            >
              <OpinionCards opinions={restOpinions} className="mt-3" />
            </ShowAllDisclosure>
          )}
        </>
      )}
    </>
  );
}

function OpinionCards({
  opinions,
  query = "",
  className,
}: {
  opinions: OpinionCardData[];
  query?: string;
  className: string;
}) {
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {opinions.map((opinion) => (
        // ふりがなが中身を置き換えたあとに React が書き換えると壊れるので、言葉ごとに作り直す
        <li key={`${opinion.id}:${query}`} tabIndex={-1}>
          <OpinionCard opinion={opinion} query={query} />
        </li>
      ))}
    </ul>
  );
}
