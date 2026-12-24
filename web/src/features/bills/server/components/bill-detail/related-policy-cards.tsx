import "server-only";

import { ChevronRight } from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { resolveInterviewThumbnail } from "@/features/interview-config/shared/utils/interview-theme";
import { routes } from "@/lib/routes";
import { RelatedPolicyCarousel } from "../../../client/components/bill-detail/related-policy-carousel";
import type { ChildPolicyCardView } from "../../../shared/utils/child-policy-card";

interface RelatedPolicyCardsProps {
  policies: ChildPolicyCardView[];
}

/** 親施策ページの「関連の取組」（子施策＝施策紹介ページへのカード、#156） */
export function RelatedPolicyCards({ policies }: RelatedPolicyCardsProps) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-bold leading-normal">関連の取組</h2>
      <RelatedPolicyCarousel
        cards={policies.map((policy) => ({
          key: policy.id,
          content: <RelatedPolicyCard policy={policy} />,
        }))}
      />
    </section>
  );
}

function RelatedPolicyCard({ policy }: { policy: ChildPolicyCardView }) {
  return (
    <Link
      href={routes.billDetail(policy.id) as Route}
      className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-raised hover:bg-muted/50"
    >
      {/* 装飾の画像なので alt は空にし、施策名は見出しで読ませる。
          縦に並べる flex の中でも縦横比（1:2）が崩れないよう、縮ませない */}
      <div className="relative aspect-[2/1] w-full shrink-0">
        <Image
          src={resolveInterviewThumbnail(policy.thumbnailUrl, null)}
          alt=""
          fill
          className="object-cover"
          sizes="(min-width: 500px) 260px, calc(100vw - 88px)"
        />
      </div>
      <div className="flex flex-1 flex-col gap-1 px-4 pt-3.5 pb-4 sm:p-3">
        <p className="text-xs text-muted-foreground">
          施策紹介
          {policy.tagLabel && ` · ${policy.tagLabel}`}
        </p>
        <h3 className="font-bold">{policy.name}</h3>
        <span className="mt-auto flex items-center gap-0.5 pt-1 text-xs font-bold text-primary-accent">
          詳しく見る
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
