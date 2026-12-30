"use client";

import { ArrowRight, LockOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PublicNotice } from "./public-setting-notice";

interface MakePublicModalProps {
  /** テーマが会話ログを公開する設定か（#278） */
  chatLogPublic: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isSubmitting: boolean;
  /** 閉じたあとのフォーカスの戻し先を決める */
  onCloseAutoFocus?: (event: Event) => void;
}

export function MakePublicModal({
  chatLogPublic,
  open,
  onOpenChange,
  onConfirm,
  isSubmitting,
  onCloseAutoFocus,
}: MakePublicModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="theme-interview gap-6 py-9"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-primary-accent text-center leading-relaxed">
            公開に切り替えますか？
          </DialogTitle>
        </DialogHeader>

        <PublicNotice chatLogPublic={chatLogPublic} />

        <div className="space-y-3">
          <Button
            onClick={onConfirm}
            disabled={isSubmitting}
            className="w-full"
          >
            <LockOpen className="mr-2 size-5" />
            {isSubmitting ? "変更中..." : "公開にする"}
            {!isSubmitting && <ArrowRight className="ml-2 size-5" />}
          </Button>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="w-full text-muted-foreground"
          >
            非公開のまま戻る
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
