"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { MakePrivateModal } from "./make-private-modal";
import { MakePublicModal } from "./make-public-modal";

interface PublicSettingToggleProps {
  initialIsPublic: boolean;
  /** テーマが会話ログを公開する設定か（#278）。公開に切り替えるときの案内を変える */
  chatLogPublic: boolean;
  /** どの声の公開設定かを示す要素の id。同じページに複数並べるとき、読み上げで区別できるようにする */
  voiceLabelId?: string;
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
  voiceLabelId,
  save,
}: PublicSettingToggleProps) {
  const id = useId();
  const router = useRouter();
  const groupRef = useRef<HTMLFieldSetElement>(null);
  const [isPublic, setIsPublic] = useState(initialIsPublic);
  // 別のタブで変えた設定も、再取得で届いたら表示に反映する
  const [serverIsPublic, setServerIsPublic] = useState(initialIsPublic);
  if (serverIsPublic !== initialIsPublic) {
    setServerIsPublic(initialIsPublic);
    setIsPublic(initialIsPublic);
  }
  // 確認中の切り替え先。null のあいだはモーダルを閉じている
  const [target, setTarget] = useState<boolean | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasError, setHasError] = useState(false);

  const handleSelect = (next: boolean) => {
    setHasError(false);
    setTarget(next);
  };

  const handleConfirm = async () => {
    // 閉じるアニメーションのあいだに押し直されても、もう一度は保存しない
    if (target === null || isSaving) return;
    setIsSaving(true);
    try {
      // 二次利用の同意は、公開なら true、非公開なら撤回として false を送る。
      // TODO(#351): 告知はモーダルからなくなった（#341）。この同意を送り続けるか決める
      const result = await save(target, target);
      if (result.success) {
        setIsPublic(target);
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
      setTarget(null);
    }
  };

  const modalProps = {
    onOpenChange: (open: boolean) => {
      if (!open && !isSaving) setTarget(null);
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
        aria-labelledby={[`${id}-label`, voiceLabelId]
          .filter(Boolean)
          .join(" ")}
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
              onChange={() => handleSelect(option.isPublic)}
              // モーダルが閉じて選択中のラジオボタンに戻ったとき、失敗したことも読み上げる
              aria-describedby={hasError ? `${id}-error` : undefined}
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

      <MakePrivateModal open={target === false} {...modalProps} />
      <MakePublicModal
        open={target === true}
        chatLogPublic={chatLogPublic}
        {...modalProps}
      />
    </div>
  );
}
