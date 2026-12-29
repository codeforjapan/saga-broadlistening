"use client";

import { Share } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ReportShareModal } from "@/features/report-reaction/client/components/report-share-modal";

interface ShareSummaryButtonProps {
  /** まとめのタイトル（共有する画像の説明と、問いがないときの共有文に使う） */
  title: string;
  shareUrl: string;
  ogImageUrl: string;
  /** 共有文に入れる問い */
  question: string | null;
}

export function ShareSummaryButton({
  title,
  shareUrl,
  ogImageUrl,
  question,
}: ShareSummaryButtonProps) {
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setIsShareModalOpen(true)}
        className="w-full text-base"
      >
        <Share className="size-6" aria-hidden="true" />
        このまとめを共有する
      </Button>
      <ReportShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        billName={title}
        shareUrl={shareUrl}
        ogImageUrl={ogImageUrl}
        shareMessage={question}
      />
    </>
  );
}
