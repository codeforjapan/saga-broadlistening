"use client";

import Autoplay from "embla-carousel-autoplay";
import { type ReactNode, useEffect, useState } from "react";
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";
import { CarouselDots } from "@/components/ui/carousel-dots";
import { cn } from "@/lib/utils";

export type TopHeroSlide = {
  key: string;
  /** スライドを表示している間の帯の背景色（bg-*） */
  bandClass: string;
  /** 表示中のドットの色（bg-*） */
  dotClass: string;
  content: ReactNode;
};

/** 自動で次のスライドへ送る間隔（ミリ秒） */
const AUTOPLAY_DELAY_MS = 3000;

interface TopHeroCarouselProps {
  slides: TopHeroSlide[];
  /** 帯（全幅）に足すクラス。余白など */
  className?: string;
  /** 帯の中の本文の幅。スライドの中身とドットに当てる（送りのアニメーションは画面幅いっぱいで行う） */
  contentClassName?: string;
}

/**
 * TOP 冒頭のカルーセル（デザイン「1. TOP」の色の帯）。
 * 表示中のスライドに合わせて帯の色とドットの色を切り替える。
 * スライドの中身は Server Component で組み立てて受け取る。
 * 3秒ごとに自動で送る。スワイプやドットで操作したときは、そこから3秒数え直す。
 * マウスを乗せている間とキーボードでフォーカスしている間は止める。
 * 「視差効果を減らす」設定の端末では自動で送らない。
 */
export function TopHeroCarousel({
  slides,
  className,
  contentClassName,
}: TopHeroCarouselProps) {
  const [api, setApi] = useState<CarouselApi>();
  const [selected, setSelected] = useState(0);
  const [autoplay] = useState(() =>
    Autoplay({
      delay: AUTOPLAY_DELAY_MS,
      // 操作で止めきらず、操作のあとから数え直す
      stopOnInteraction: false,
      // マウスを乗せている間・キーボードでフォーカスしている間は止める（フォーカスは既定で止まる）
      stopOnMouseEnter: true,
      breakpoints: { "(prefers-reduced-motion: reduce)": { active: false } },
    })
  );

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setSelected(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  return (
    <div
      className={cn(
        "rounded-b-4xl transition-colors duration-500",
        slides[selected]?.bandClass,
        className
      )}
    >
      <Carousel
        setApi={setApi}
        opts={{ loop: true }}
        plugins={[autoplay]}
        aria-roledescription="カルーセル"
        aria-label="CHIKATの紹介"
      >
        <CarouselContent>
          {slides.map((slide, index) => (
            <CarouselItem
              key={slide.key}
              aria-roledescription="スライド"
              aria-label={`${index + 1} / ${slides.length}`}
            >
              <div className={contentClassName}>{slide.content}</div>
            </CarouselItem>
          ))}
        </CarouselContent>

        <CarouselDots
          keys={slides.map((slide) => slide.key)}
          selected={selected}
          onSelect={(index) => {
            api?.scrollTo(index);
            autoplay.reset();
          }}
          selectedClassName={slides[selected]?.dotClass}
          className={cn("pc:mt-3", contentClassName)}
        />
      </Carousel>
    </div>
  );
}
