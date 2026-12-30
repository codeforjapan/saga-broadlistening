import type { Route } from "next";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

interface InterviewConsentNoteProps {
  /** 押すと同意になるボタンの名前 */
  buttonName: string;
  /** 規約と合わせて同意する、画面の説明（「このページの内容」など） */
  contentName: string;
  className?: string;
}

/** 対話を始めるボタンに添える同意文 */
export function InterviewConsentNote({
  buttonName,
  contentName,
  className,
}: InterviewConsentNoteProps) {
  return (
    <p
      className={cn("text-xs leading-relaxed text-muted-foreground", className)}
    >
      「{buttonName}」を押すと、{contentName}と
      <Link
        href={routes.terms() as Route}
        className="underline underline-offset-2"
      >
        利用規約
      </Link>
      ・
      <Link
        href={routes.privacy() as Route}
        className="underline underline-offset-2"
      >
        プライバシーポリシー
      </Link>
      に同意したものとします。
    </p>
  );
}
