import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface BarHeadingProps {
  as?: "h1" | "h2" | "h3" | "p";
  /** 文字の大きさや、青以外にするときの文字色を指定する */
  className?: string;
  children: ReactNode;
}

/**
 * 左に縦バーの付いた見出し（TOP のリード、みてみての見出し、免責の見出し）。
 * バーは border-left なので、見出しが2行になっても文字の高さに合わせて伸びる。
 */
export function BarHeading({
  as: Tag = "h2",
  className,
  children,
}: BarHeadingProps) {
  return (
    <Tag
      className={cn(
        "border-l-4 border-decor pl-3 font-bold text-primary-accent",
        className
      )}
    >
      {children}
    </Tag>
  );
}
