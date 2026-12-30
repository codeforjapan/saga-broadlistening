import "server-only";

import { About } from "@/components/top/about";
import { BillDisclaimer } from "@/features/bills/client/components/bill-detail/bill-disclaimer";
import { cn } from "@/lib/utils";
import { usesThemeGrid } from "../../shared/utils/theme-card-view";
import type { TopTheme } from "../loaders/get-top-themes";
import { ThemeCard } from "./theme-card";
import { TopHero } from "./top-hero";

/** TOP の本文の幅（デザインの 1000px ＋ 左右の余白 24px） */
const TOP_CONTENT_CLASS = "mx-auto w-full max-w-[1048px] px-6";

interface TopPageProps {
  themes: TopTheme[];
}

/**
 * TOP ページ（Epic #162 / #155、デザイン「1. TOP」）。
 * 冒頭に CHIKAT・みてみて・きかせてを紹介するカルーセルを置き、
 * その下にテーマカードを並べる。
 */
export function TopPage({ themes }: TopPageProps) {
  const isGrid = usesThemeGrid(themes.length);

  return (
    <div className="bg-background">
      {/* TOP はヘッダーを置かないので、カルーセルがページの最上部になる */}
      <TopHero
        themes={themes}
        className="pt-5 pb-3.5 pc:pb-7"
        contentClassName={TOP_CONTENT_CLASS}
      />

      {themes.length > 0 && (
        <div
          className={cn(
            TOP_CONTENT_CLASS,
            "grid gap-5 pt-[30px] pb-7 md:gap-7 md:pt-5 md:pb-12",
            isGrid && "md:grid-cols-2"
          )}
        >
          {themes.map((theme, index) => (
            <ThemeCard
              key={theme.policyId}
              theme={theme}
              stacked={isGrid}
              // グリッドでは2枚目までがファーストビューに入る
              priority={index < (isGrid ? 2 : 1)}
            />
          ))}
        </div>
      )}

      {/* About はデザインどおりスマホでは左右の余白を 16px にする */}
      <div className={cn(TOP_CONTENT_CLASS, "max-md:px-4")}>
        <About />
        <BillDisclaimer />
      </div>
    </div>
  );
}
