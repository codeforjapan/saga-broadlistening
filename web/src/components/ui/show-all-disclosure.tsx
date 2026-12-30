"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { type ReactNode, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";

interface ShowAllDisclosureProps {
  /** 閉じているときのボタンの文言（「12トピックすべて見る」など） */
  openLabel: string;
  /** 開いているときのボタンの文言 */
  closeLabel: string;
  /**
   * はじめは隠しておく、一覧の残り。
   * 開いたときのフォーカスの移り先として、リンクか tabIndex={-1} の要素を1つ以上含める
   */
  children: ReactNode;
}

/** 一覧の残りを、下のボタンで開閉する */
export function ShowAllDisclosure({
  openLabel,
  closeLabel,
  children,
}: ShowAllDisclosureProps) {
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
      // 開いた分はボタンより前に並ぶので、読み飛ばさないよう最初の1件へ移す。
      // ブラウザがボタンの位置を保つと画面より上に開くことがあり、そのときも見える位置まで動く
      contentRef.current?.querySelector<HTMLElement>("a, [tabindex]")?.focus();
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
        {isOpen ? closeLabel : openLabel}
        {isOpen ? (
          <ChevronUp aria-hidden="true" />
        ) : (
          <ChevronDown aria-hidden="true" />
        )}
      </Button>
    </>
  );
}
