"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { type ReactNode, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";

interface TopicDisclosureProps {
  /** 開いたときに見えるトピックの総数（はじめから見えている分も含む） */
  totalCount: number;
  /** はじめは隠しておくトピック */
  children: ReactNode;
}

/** 「〇トピックすべて見る」「トピックを閉じる」のボタンと、それで開閉する残りのトピック */
export function TopicDisclosure({
  totalCount,
  children,
}: TopicDisclosureProps) {
  const [isOpen, setIsOpen] = useState(false);
  const contentId = useId();
  const contentRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const toggle = () => {
    flushSync(() => setIsOpen(!isOpen));
    if (isOpen) {
      // 閉じるとボタンより上が一気に短くなり、画面の外へ出てしまうので、見える位置に戻す
      buttonRef.current?.scrollIntoView({ block: "center" });
    } else {
      // 開いた分はボタンより前に並ぶので、キーボードで読み飛ばさないよう最初の1件へ移す。
      // ブラウザがボタンの位置を保つと画面より上に開くことがあり、そのときも見える位置まで動く
      contentRef.current?.querySelector("a")?.focus();
    }
  };

  return (
    <>
      <div ref={contentRef} id={contentId} hidden={!isOpen}>
        {children}
      </div>
      <Button
        ref={buttonRef}
        type="button"
        variant="outline"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={toggle}
        className="mt-4 h-12 w-full border-2 border-decor text-[15px] text-primary-accent"
      >
        {isOpen
          ? "トピックを閉じる"
          : `${totalCount.toLocaleString("ja-JP")}トピックすべて見る`}
        {isOpen ? (
          <ChevronUp aria-hidden="true" />
        ) : (
          <ChevronDown aria-hidden="true" />
        )}
      </Button>
    </>
  );
}
