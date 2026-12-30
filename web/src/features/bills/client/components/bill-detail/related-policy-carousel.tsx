"use client";

import { type ReactNode, useRef, useState } from "react";
import { CarouselDots } from "@/components/ui/carousel-dots";

interface RelatedPolicyCarouselProps {
  cards: { key: string; content: ReactNode }[];
}

/**
 * 関連の取組のカード。スマホでは1枚ずつ横にめくり、sm 以上では3列に並べる。
 * スマホでは1枚の幅を枠の幅と同じにするので、送った量からいまの枚数が分かる。
 */
export function RelatedPolicyCarousel({ cards }: RelatedPolicyCarouselProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const [selected, setSelected] = useState(0);

  const scrollToCard = (index: number) => {
    const list = listRef.current;
    list?.scrollTo({ left: index * list.clientWidth });
  };

  return (
    <div className="flex flex-col gap-2">
      <ul
        ref={listRef}
        onScroll={({ currentTarget: list }) =>
          setSelected(Math.round(list.scrollLeft / list.clientWidth))
        }
        // pb は、横スクロールの枠でカードの影が切れないようにするため
        className="scrollbar-hide -mx-4 flex snap-x snap-mandatory overflow-x-auto pb-2 motion-safe:scroll-smooth sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible"
      >
        {cards.map((card) => (
          <li
            key={card.key}
            className="w-full shrink-0 snap-center snap-always px-11 sm:px-0"
          >
            {card.content}
          </li>
        ))}
      </ul>
      {cards.length > 1 && (
        <CarouselDots
          keys={cards.map((card) => card.key)}
          selected={selected}
          onSelect={scrollToCard}
          className="sm:hidden"
        />
      )}
    </div>
  );
}
