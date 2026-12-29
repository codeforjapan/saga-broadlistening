"use client";

import { ArrowRight, Check, Info } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  InterviewStepFrame,
  STEP_PRIMARY_BUTTON_CLASS,
  STEP_SECONDARY_BUTTON_CLASS,
} from "@/features/interview-session/client/components/interview-step-dialog";

interface InterviewPublicConsentStepProps {
  /** テーマが会話ログを公開する設定か（#278）。公開されるものの案内を変える */
  chatLogPublic: boolean;
  onBack: () => void;
  onSubmit: (isPublic: boolean) => void;
  isSubmitting: boolean;
  error?: string | null;
}

/** STEP 3：公開設定（#276・#340）。公開するか選んで提出する */
export function InterviewPublicConsentStep({
  chatLogPublic,
  onBack,
  onSubmit,
  isSubmitting,
  error,
}: InterviewPublicConsentStepProps) {
  // 「送信中」は選んだほうのボタンに出す（非公開を選んだのに、公開で送ったように見せない）
  const [chosen, setChosen] = useState<boolean | null>(null);
  const submit = (isPublic: boolean) => {
    setChosen(isPublic);
    onSubmit(isPublic);
  };
  const isSending = (isPublic: boolean) => isSubmitting && chosen === isPublic;

  return (
    <InterviewStepFrame
      step={3}
      onBack={onBack}
      isBackDisabled={isSubmitting}
      title={
        <>
          あなたの声をみんなに
          <br />
          公開しますか？
        </>
      }
      description="公開・非公開は、あとから変更できます。"
      footer={
        <>
          {error && <p className="mb-1 text-sm text-destructive">{error}</p>}
          <Button
            onClick={() => submit(true)}
            disabled={isSubmitting}
            className={STEP_PRIMARY_BUTTON_CLASS}
          >
            {isSending(true) ? "送信中..." : "公開して声を届ける"}
            {!isSending(true) && <ArrowRight className="size-5" />}
          </Button>
          <Button
            variant="ghost"
            onClick={() => submit(false)}
            disabled={isSubmitting}
            className={STEP_SECONDARY_BUTTON_CLASS}
          >
            {isSending(false) ? "送信中..." : "公開せずに声を届ける"}
          </Button>
        </>
      }
    >
      <PublicNotice chatLogPublic={chatLogPublic} />
    </InterviewStepFrame>
  );
}

function PublicNotice({ chatLogPublic }: { chatLogPublic: boolean }) {
  const headingId = useId();
  const notices = [
    // 会話ログを公開するテーマの文言は未決定（#351）。決まるまでは、原文も公開することだけを伝える
    ...(chatLogPublic
      ? [
          "公開されるのは、あなたが確認した「声のまとめ」と、AIとの会話のやりとり（原文）です。",
        ]
      : [
          "公開されるのは、あなたが確認した「声のまとめ」です。",
          "AIとの会話のやりとり（原文）は公開しません。",
        ]),
    "個人が特定できる情報（名前、連絡先、住所など）は掲載しません。",
  ];

  return (
    <div className="rounded-[12px] border border-decor px-4 py-3.5 text-sm">
      <p
        id={headingId}
        className="flex items-center gap-2 font-bold text-primary-accent"
      >
        <Info className="size-4 shrink-0" />
        公開する場合のご注意
      </p>
      <ul aria-labelledby={headingId} className="mt-2 space-y-1.5">
        {notices.map((notice) => (
          <li key={notice} className="flex gap-2 leading-[1.6]">
            <Check className="mt-[3px] size-4 shrink-0 text-decor" />
            {notice}
          </li>
        ))}
      </ul>
    </div>
  );
}
