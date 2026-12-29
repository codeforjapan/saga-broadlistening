import { MessageSquare } from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { policyInterviewTarget } from "@/features/interview-config/shared/types/interview-target";
import { getInterviewLPLink } from "@/features/interview-config/shared/utils/interview-links";
import { cn } from "@/lib/utils";
import { formatDateWithDots } from "@/lib/utils/date";
import { BillDetailShareButton } from "../../../client/components/bill-detail/bill-detail-share-button";
import { BillTag } from "../../../client/components/bill-list/bill-tag";
import { getBillShareData } from "../../../client/utils/share";
import type { BillWithContent } from "../../../shared/types";

interface BillDetailHeaderProps {
  bill: BillWithContent;
  hasInterviewConfig?: boolean;
  /** 意見数（トピック分析の total_opinions）。回答者数（人数）ではない点に注意。 */
  opinionCount?: number;
  /** 公開トピック数。1件以上なら件数を併記する。 */
  topicCount?: number;
  /** 件数のリンク先（getOpinionCountLink）。読めるページがなければ null で、件数だけを出す。 */
  countHref?: string | null;
}

export async function BillDetailHeader({
  bill,
  hasInterviewConfig,
  opinionCount,
  topicCount,
  countHref,
}: BillDetailHeaderProps) {
  const countLabel = (
    <>
      <MessageSquare className="size-4 relative top-[1px]" />
      <span className="text-[14px] font-bold leading-[14px] tracking-[0.14px]">
        {topicCount != null && topicCount > 0 && `${topicCount}件のトピック・`}
        {opinionCount}件のご意見
      </span>
    </>
  );
  // 本文のタイトルがない施策でも、見出しに施策名を出す
  const displayTitle = bill.bill_content?.title || bill.name;
  const displaySummary = bill.bill_content?.summary;

  const { shareUrl, shareMessage, thumbnailUrl } = await getBillShareData(bill);

  return (
    <div
      className={cn(
        "mb-8 bg-white rounded-b-4xl",
        // スマホでは固定ヘッダーにサムネイルが隠れないよう、ヘッダーの高さぶん下げる
        bill.thumbnail_url && "mt-24 md:mt-0"
      )}
    >
      {bill.thumbnail_url ? (
        // スマホでは縦横比 1:2 で固定し、md 以上はこれまでどおり高さ 320px
        <div className="relative aspect-[2/1] w-full md:aspect-auto md:h-80">
          <Image
            src={bill.thumbnail_url}
            alt={bill.name}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            priority
          />
        </div>
      ) : (
        <div className="w-full h-20 bg-white-100" />
      )}

      <div className="px-4 pt-8 mb-3">
        <h1 className="text-2xl font-bold mb-3">{displayTitle}</h1>
        <div className="flex flex-row gap-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            {bill.published_at && (
              <time>{formatDateWithDots(bill.published_at)} 公開</time>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 pb-8">
        {displaySummary && (
          <p className="mb-4 leading-relaxed">{displaySummary}</p>
        )}

        {/* タグ表示 */}
        {bill.tags && bill.tags.length > 0 && (
          <div className="flex flex-wrap gap-3 mb-4">
            {bill.tags.map((tag) => (
              <BillTag key={tag.id} tag={tag} />
            ))}
          </div>
        )}

        {opinionCount != null &&
          opinionCount > 0 &&
          (countHref ? (
            <Link
              href={countHref as Route}
              className="flex items-center gap-1 mb-4 text-primary-accent hover:opacity-80"
            >
              {countLabel}
            </Link>
          ) : (
            <p className="flex items-center gap-1 mb-4 text-primary-accent">
              {countLabel}
            </p>
          ))}
        <div className="flex items-center gap-2">
          {hasInterviewConfig && (
            <Button
              variant="default"
              size="sm"
              asChild
              className="bg-secondary text-[13px] font-bold text-foreground gap-1.5 py-1 px-3"
            >
              <Link
                href={
                  getInterviewLPLink(policyInterviewTarget(bill.id)) as Route
                }
              >
                <Image
                  src="/icons/interview-cooperation.svg"
                  alt=""
                  width={23}
                  height={23}
                />
                AIインタビューに協力する
              </Link>
            </Button>
          )}
          <BillDetailShareButton
            shareMessage={shareMessage}
            shareUrl={shareUrl}
            thumbnailUrl={thumbnailUrl}
          />
        </div>
      </div>
    </div>
  );
}
