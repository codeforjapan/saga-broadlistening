"use client";

import { CircleAlert, Share } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EXTERNAL_LINKS } from "@/config/external-links";
import { BillShareModal } from "./bill-share-modal";

interface BillShareButtonsClientProps {
  shareMessage: string;
  shareUrl: string;
  thumbnailUrl?: string | null;
}

export function BillShareButtonsClient({
  shareMessage,
  shareUrl,
  thumbnailUrl,
}: BillShareButtonsClientProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleShare = () => {
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleReport = () => {
    window.open(EXTERNAL_LINKS.REPORT, "_blank");
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        <Button variant="outline" onClick={handleShare} className="text-base">
          <Share className="size-6" aria-hidden="true" />
          記事を共有する
        </Button>
        <Button variant="outline" onClick={handleReport} className="text-base">
          <CircleAlert className="size-6" aria-hidden="true" />
          問題を報告する
        </Button>
      </div>

      {/* 共有モーダル */}
      <BillShareModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        shareMessage={shareMessage}
        shareUrl={shareUrl}
        thumbnailUrl={thumbnailUrl}
      />
    </>
  );
}
