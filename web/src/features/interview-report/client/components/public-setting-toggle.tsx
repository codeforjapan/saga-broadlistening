"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { MakePrivateModal } from "./make-private-modal";
import { MakePublicModal } from "./make-public-modal";

interface PublicSettingToggleProps {
  initialIsPublic: boolean;
  /** テーマが会話ログを公開する設定か（#278）。公開に切り替えるときの案内を変える */
  chatLogPublic: boolean;
  /** 公開設定を保存する。Server Component から updatePublicSetting を渡す */
  save: (
    isPublic: boolean,
    isDataReuseConsented: boolean
  ) => Promise<{ success: boolean }>;
}

const OPTIONS = [
  { label: "公開", isPublic: true },
  { label: "非公開", isPublic: false },
];

/**
 * 本人が自分の声の公開・非公開を切り替える（#341）。
 * 選んでいないほうを押すと確認のモーダルを開き、保存できたときだけ選択を変える。
 */
export function PublicSettingToggle({
  initialIsPublic,
  chatLogPublic,
  save,
}: PublicSettingToggleProps) {
  const id = useId();
  const router = useRouter();
  const groupRef = useRef<HTMLFieldSetElement>(null);
  const [isPublic, setIsPublic] = useState(initialIsPublic);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasError, setHasError] = useState(false);

  const handleSelect = () => {
    setHasError(false);
    setIsConfirming(true);
  };

  const handleConfirm = async () => {
    const next = !isPublic;
    setIsSaving(true);
    try {
      // 二次利用の同意は、公開なら true、非公開なら撤回として false を送る。
      // TODO(#351): 告知はモーダルからなくなった（#341）。この同意を送り続けるか決める
      const result = await save(next, next);
      if (result.success) {
        setIsPublic(next);
        // ほかのページへ進んでから戻ったときに、変える前の設定を出さない
        router.refresh();
      } else {
        setHasError(true);
      }
    } catch (error) {
      console.error("Failed to update public setting:", error);
      setHasError(true);
    } finally {
      setIsSaving(false);
      setIsConfirming(false);
    }
  };

  const modalProps = {
    onOpenChange: (open: boolean) => {
      if (!isSaving) setIsConfirming(open);
    },
    onConfirm: handleConfirm,
    isSubmitting: isSaving,
    // 開いたボタンがないモーダルなので、閉じたら選択中のラジオボタンに戻す
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      groupRef.current
        ?.querySelector<HTMLInputElement>("input:checked")
        ?.focus();
    },
  };

  return (
    <div>
      <fieldset
        ref={groupRef}
        aria-labelledby={`${id}-label`}
        aria-describedby={hasError ? `${id}-error` : undefined}
        className="flex items-center gap-6 text-[13px] font-bold"
      >
        <span id={`${id}-label`}>公開設定</span>
        {OPTIONS.map((option) => (
          <label
            key={option.label}
            className="flex cursor-pointer items-center gap-1.5 py-4.5"
          >
            <input
              type="radio"
              name={id}
              checked={option.isPublic === isPublic}
              onChange={handleSelect}
              className="size-4 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-input bg-clip-content p-0.5 checked:border-decor checked:bg-decor forced-colors:appearance-auto"
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      {hasError && (
        <p
          id={`${id}-error`}
          role="alert"
          className="w-0 min-w-full pb-4 text-left text-[13px] text-destructive"
        >
          公開設定を変更できませんでした。もう一度お試しください。
        </p>
      )}

      <MakePrivateModal open={isConfirming && isPublic} {...modalProps} />
      <MakePublicModal
        open={isConfirming && !isPublic}
        chatLogPublic={chatLogPublic}
        {...modalProps}
      />
    </div>
  );
}
