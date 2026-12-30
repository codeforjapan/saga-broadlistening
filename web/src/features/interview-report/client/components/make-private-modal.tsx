"use client";

import { ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PrivateNotice } from "./public-setting-notice";

interface MakePrivateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isSubmitting: boolean;
  /** 閉じたあとのフォーカスの戻し先を決める */
  onCloseAutoFocus?: (event: Event) => void;
}

export function MakePrivateModal({
  open,
  onOpenChange,
  onConfirm,
  isSubmitting,
  onCloseAutoFocus,
}: MakePrivateModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="theme-interview gap-6 py-9"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-primary-accent text-center leading-relaxed">
            非公開に切り替えますか？
          </DialogTitle>
        </DialogHeader>

        <PrivateNotice />

        <div className="space-y-3">
          <Button
            onClick={onConfirm}
            disabled={isSubmitting}
            variant="outline"
            className="w-full"
          >
            <Lock className="mr-2 size-5" />
            {isSubmitting ? "変更中..." : "非公開にする"}
            {!isSubmitting && <ArrowRight className="ml-2 size-5" />}
          </Button>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="w-full text-muted-foreground"
          >
            公開のまま戻る
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
