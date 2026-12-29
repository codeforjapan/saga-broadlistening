import { ArrowLeft } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChikatServiceLogo } from "@/components/chikat-logo";

interface KikasetePageLayoutProps {
  /** 「戻る」の行き先。なければ「戻る」を出さない */
  backHref: string | null;
  children: ReactNode;
}

/**
 * きかせての結果を読むページ（意見の詳細・みんなの声のまとめ・トピック詳細）の共通の枠。
 * 白い背景の上に、「戻る」ときかせてロゴを置く。アクセントはきかせての緑にする。
 */
export function KikasetePageLayout({
  backHref,
  children,
}: KikasetePageLayoutProps) {
  return (
    // 本文の地（main の薄青グレー）が下に見えないよう、main と同じ高さまで白くする
    <div className="theme-interview min-h-[inherit] bg-background px-4 pt-22 pb-12 md:px-8 md:pt-4">
      {backHref && (
        <Link
          href={backHref as Route}
          className="inline-flex h-11 items-center gap-1 pr-2 text-sm font-bold md:text-[15px]"
        >
          <ArrowLeft className="size-4.5" aria-hidden="true" />
          戻る
        </Link>
      )}
      <ChikatServiceLogo
        variant="kikasete"
        className="mt-1 h-auto w-41 md:mt-2 md:w-50"
      />
      {children}
    </div>
  );
}
