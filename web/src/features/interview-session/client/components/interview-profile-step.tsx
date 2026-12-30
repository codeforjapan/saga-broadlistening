"use client";

import { BRAND_CONFIG } from "@mirai-gikai/branding/config";
import { ArrowRight } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { UserProfileForm } from "@/features/user-profile/client/hooks/use-user-profile-form";
import {
  USER_PROFILE_OPTIONS,
  type UserProfileOption,
} from "@/features/user-profile/shared/constants/user-profile-options";
import type { UserProfileFormValues } from "@/features/user-profile/shared/types/user-profile";
import {
  InterviewStepFrame,
  STEP_PRIMARY_BUTTON_CLASS,
  STEP_SECONDARY_BUTTON_CLASS,
} from "./interview-step-dialog";

/** 画面に出す質問（この順） */
const PROFILE_QUESTIONS: readonly {
  name: keyof UserProfileFormValues;
  label: string;
}[] = [
  { name: "ageGroup", label: "年代" },
  { name: "gender", label: "性別" },
  { name: "area", label: "住んでいるエリア（大まかに）" },
  {
    name: "priorSubmission",
    label: `${BRAND_CONFIG.siteName}以外で佐賀市に意見を届けたことがありますか？`,
  },
];

interface InterviewProfileStepProps {
  form: UserProfileForm;
  onBack: () => void;
  /** 「次へ」「スキップ」のどちらでも呼ぶ。何も選ばなくても進める */
  onNext: () => void;
}

/** STEP 2：属性の質問（#275）。答えたくない項目はとばせる */
export function InterviewProfileStep({
  form,
  onBack,
  onNext,
}: InterviewProfileStepProps) {
  // 保存を待つあいだにこのステップを離れたら、保存が終わっても先へ進めない
  const isShownRef = useRef(false);
  useEffect(() => {
    isShownRef.current = true;
    return () => {
      isShownRef.current = false;
    };
  }, []);

  const handleNext = async () => {
    await form.save();
    if (isShownRef.current) onNext();
  };

  return (
    <InterviewStepFrame
      step={2}
      onBack={onBack}
      title="あなたについて教えてください"
      description="答えたくない項目は、とばしても大丈夫です。"
      divider
      footer={
        <>
          <Button
            onClick={handleNext}
            disabled={form.isSaving}
            className={STEP_PRIMARY_BUTTON_CLASS}
          >
            {form.isSaving ? "保存中..." : "次へ"}
            {!form.isSaving && <ArrowRight className="size-5" />}
          </Button>
          <Button
            variant="ghost"
            onClick={onNext}
            disabled={form.isSaving}
            className={STEP_SECONDARY_BUTTON_CLASS}
          >
            スキップ
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {PROFILE_QUESTIONS.map(({ name, label }) => (
          <ProfileSelect
            key={name}
            label={label}
            value={form.values[name]}
            onValueChange={(value) => form.setValue(name, value)}
            options={USER_PROFILE_OPTIONS[name]}
            disabled={form.isSaving}
          />
        ))}
      </div>
    </InterviewStepFrame>
  );
}

function ProfileSelect({
  label,
  value,
  onValueChange,
  options,
  disabled,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly UserProfileOption[];
  disabled: boolean;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block font-bold">
        {label}
      </label>
      <Select value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectTrigger
          id={id}
          className="h-12 w-full rounded-xl border-border bg-white px-4 text-base data-[size=default]:h-12 [&>svg]:size-5 [&>svg]:opacity-100"
        >
          <SelectValue placeholder="選択してください" />
        </SelectTrigger>
        <SelectContent className="theme-interview">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
