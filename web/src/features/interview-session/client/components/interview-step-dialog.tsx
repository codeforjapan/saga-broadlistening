"use client";

import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const INTERVIEW_SUBMIT_TOTAL_STEPS = 3;

/** 先へ進むボタン（緑の塗り） */
export const STEP_PRIMARY_BUTTON_CLASS = "bg-decor text-base text-foreground";
/** その下に置く、文字だけのボタン（variant="ghost"） */
export const STEP_SECONDARY_BUTTON_CLASS =
  "h-11 text-base text-muted-foreground";

interface InterviewStepDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** まとめの文章を読む STEP 1 だけ、PC で幅を広げる */
  wide?: boolean;
  children: ReactNode;
}

/**
 * まとめ確認から提出までのモーダル（#274）。高さは画面の95%までにし、
 * 中身は InterviewStepFrame で上部・スクロールする本文・下に固定するボタンに分ける。
 * 共通の DialogContent はほかのモーダルも使うので、ここでクラスを上書きする
 */
export function InterviewStepDialog({
  open,
  onOpenChange,
  wide = false,
  children,
}: InterviewStepDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "theme-interview flex max-h-[95dvh] flex-col gap-0 overflow-hidden p-0",
          wide && "sm:max-w-[560px]"
        )}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

interface InterviewStepFrameProps {
  step: number;
  /** STEP 2・3 で左上に出す「戻る」 */
  onBack?: () => void;
  /** 上部の見出し。なければ本文側で DialogTitle を出すこと */
  title?: ReactNode;
  description?: ReactNode;
  /** 見出しと本文のあいだに線を引くか（PC だけ） */
  divider?: boolean;
  children: ReactNode;
  footer: ReactNode;
}

/** 3つのステップで共通の枠。本文だけをスクロールし、ボタンは常に見えるようにする */
export function InterviewStepFrame({
  step,
  onBack,
  title,
  description,
  divider = false,
  children,
  footer,
}: InterviewStepFrameProps) {
  // 「あと少しです！」は STEP 2 から出す。STEP 1 はまとめを読むだけの画面で、余白も広い（#338）
  const isInputStep = step > 1;
  const paddingX = isInputStep ? "px-5 md:px-7" : "px-5 md:px-8";

  return (
    <>
      <div
        className={cn(
          "relative shrink-0 pt-6 text-center",
          paddingX,
          isInputStep ? "md:pt-7" : "md:pt-8"
        )}
      >
        {onBack && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="absolute top-3.5 left-1 gap-0.5 text-[13px] text-muted-foreground md:top-4.5 md:left-2"
          >
            <ArrowLeft className="size-5" />
            戻る
          </Button>
        )}
        <p className="text-xs font-bold tracking-wider text-muted-foreground">
          STEP {step} / {INTERVIEW_SUBMIT_TOTAL_STEPS}
        </p>
        {isInputStep && (
          <p className="mt-1.5 flex items-center justify-center gap-1.5 text-sm font-bold text-primary-accent md:text-base">
            <Image
              src="/illustrations/chikat-wink.png"
              alt=""
              width={26}
              height={24}
              className="h-[22px] w-auto md:h-6"
            />
            あと少しです！
          </p>
        )}
        {title && (
          <DialogTitle
            className={cn(
              "text-xl font-bold leading-normal md:text-[22px]",
              isInputStep ? "mt-3" : "mt-1"
            )}
          >
            {title}
          </DialogTitle>
        )}
        {description ? (
          <DialogDescription
            className={cn(
              "leading-[1.7]",
              isInputStep ? "mt-1.5" : "mt-2 text-[13px] md:text-sm"
            )}
          >
            {description}
          </DialogDescription>
        ) : (
          // 説明のないステップでも Radix の警告が出ないように空にしておく
          <DialogDescription className="sr-only" />
        )}
        {divider && <div className="mt-3 hidden h-px bg-border md:block" />}
      </div>
      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto pt-4",
          paddingX,
          isInputStep ? "pb-2" : "pb-4"
        )}
      >
        {children}
      </div>
      <div
        className={cn(
          "flex shrink-0 flex-col gap-1 pt-3",
          paddingX,
          isInputStep ? "pb-3 md:pb-5" : "pb-4 md:pb-6"
        )}
      >
        {footer}
      </div>
    </>
  );
}
