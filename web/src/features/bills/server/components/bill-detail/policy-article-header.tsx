import "server-only";

import { ChevronLeft } from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { BarHeading } from "@/components/bar-heading";
import { Container } from "@/components/layouts/container";
import { ServiceLogoRow } from "@/components/service-logo-row";
import { routes } from "@/lib/routes";
import { formatDateWithDots } from "@/lib/utils/date";
import type { BillWithContent } from "../../../shared/types";

interface PolicyArticleHeaderProps {
  bill: BillWithContent;
}

/**
 * 親施策ページ（みてみて）の上部。戻るリンク、ロゴ、タイトル、公開日、画像の順に並べる。
 * 要約は TOP のカードの説明文なので、ここには出さない（#320）。
 */
export function PolicyArticleHeader({ bill }: PolicyArticleHeaderProps) {
  return (
    // スマホでは固定ヘッダーに隠れないよう、ヘッダーの高さぶん下げる
    <div className="pt-22 md:pt-4">
      <Container>
        <Link
          href={routes.home() as Route}
          className="inline-flex h-9 items-center gap-0.5 pr-3 text-sm font-bold"
        >
          <ChevronLeft className="size-4.5" aria-hidden="true" />
          戻る
        </Link>
        <div className="mt-2 mb-6">
          <ServiceLogoRow variant="mitemite" logoClassName="h-8" />
        </div>
        <BarHeading
          as="h1"
          className="text-[22px] leading-normal text-foreground md:text-2xl"
        >
          {/* 本文のタイトルがない施策でも、見出しに施策名を出す */}
          {bill.bill_content?.title || bill.name}
        </BarHeading>
        {bill.published_at && (
          <time className="mt-3 block pl-4 text-xs font-medium text-muted-foreground">
            {formatDateWithDots(bill.published_at)} 公開
          </time>
        )}
      </Container>
      {bill.thumbnail_url && (
        <div className="relative mt-5 aspect-[29/10] w-full">
          <Image
            src={bill.thumbnail_url}
            alt={bill.name}
            fill
            className="object-cover"
            sizes="(min-width: 1320px) 850px, (min-width: 1000px) calc(100vw - 470px), (min-width: 700px) 700px, 100vw"
            priority
          />
        </div>
      )}
    </div>
  );
}
