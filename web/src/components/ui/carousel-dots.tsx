"use client";

import { cn } from "@/lib/utils";
import { Button } from "./button";

interface CarouselDotsProps {
  /** スライドの key。並び順どおりに1つずつドットを出す */
  keys: string[];
  selected: number;
  onSelect: (index: number) => void;
  /** 表示中のドットの色（bg-*） */
  selectedClassName?: string;
  className?: string;
}

/** カルーセルのページ送りのドット。表示中のドットだけ横に長くする */
export function CarouselDots({
  keys,
  selected,
  onSelect,
  selectedClassName = "bg-decor",
  className,
}: CarouselDotsProps) {
  return (
    <div className={cn("flex flex-wrap justify-center", className)}>
      {keys.map((key, index) => {
        const isCurrent = index === selected;
        return (
          <Button
            key={key}
            variant="ghost"
            size="icon"
            aria-label={`${index + 1}枚目を表示`}
            aria-current={isCurrent}
            onClick={() => onSelect(index)}
            className="size-7 p-0 hover:bg-transparent pc:size-8"
          >
            <span
              className={cn(
                "block h-2 rounded-full transition-all pc:h-2.5",
                isCurrent
                  ? cn("w-[22px]", selectedClassName)
                  : "w-2 bg-foreground/15"
              )}
            />
          </Button>
        );
      })}
    </div>
  );
}
