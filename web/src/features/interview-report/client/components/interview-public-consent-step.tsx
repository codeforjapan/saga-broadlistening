"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  InterviewStepFrame,
  STEP_PRIMARY_BUTTON_CLASS,
  STEP_SECONDARY_BUTTON_CLASS,
} from "@/features/interview-session/client/components/interview-step-dialog";
import { PublicNotice } from "./public-setting-notice";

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
