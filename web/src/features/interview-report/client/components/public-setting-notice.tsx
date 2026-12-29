"use client";

import { Check, Info } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";

/** 公開するときの注意。STEP 3（#340）と、公開に切り替えるモーダル（#341）で使う */
export function PublicNotice({
  chatLogPublic,
}: {
  /** テーマが会話ログを公開する設定か（#278）。公開されるものの案内を変える */
  chatLogPublic: boolean;
}) {
  return (
    <NoticeBox
      heading="公開する場合のご注意"
      items={[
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
      ]}
    />
  );
}

/** 非公開にするとどうなるか。非公開に切り替えるモーダルで使う */
export function PrivateNotice() {
  return (
    <NoticeBox
      items={[
        "非公開にした場合、あなたのご意見が世の中に公開されることはありません。",
        "佐賀市の施策検討に最大限活用させていただきます。",
      ]}
    />
  );
}

/** 緑の細い枠に、チェック付きの項目を並べる */
function NoticeBox({ heading, items }: { heading?: string; items: string[] }) {
  const headingId = useId();

  return (
    <div className="rounded-[12px] border-[1.5px] border-decor px-4 py-3.5 text-sm">
      {heading && (
        <p
          id={headingId}
          className="flex items-center gap-2 font-bold text-primary-accent"
        >
          <Info className="size-4 shrink-0" />
          {heading}
        </p>
      )}
      <ul
        aria-labelledby={heading ? headingId : undefined}
        className={cn("space-y-1.5", heading && "mt-2")}
      >
        {items.map((item) => (
          <li key={item} className="flex gap-2 leading-[1.6]">
            <Check className="mt-[3px] size-4 shrink-0 text-decor" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
