import Image from "next/image";
import { DifficultySelector } from "@/features/bill-difficulty/client/components/difficulty-selector";
import { getDifficultyLevel } from "@/features/bill-difficulty/server/loaders/get-difficulty-level";
import { RubyInlineToggle } from "@/lib/rubyful/ruby-inline-toggle";

/** 本文の途中に入れる、説明の詳しさとふりがなの切り替え */
export function DifficultyInfoCard() {
  return (
    <div className="overflow-hidden rounded-xl bg-white p-6 my-10">
      <DifficultyHint />
    </div>
  );
}

/** 枠のない中身。親施策ページのヒント（PolicyHintsCard）でも使う */
export async function DifficultyHint() {
  const level = await getDifficultyLevel();
  return (
    <div className="relative min-h-26 flex flex-col justify-center">
      <div className="relative z-1 flex flex-col gap-2">
        <p className="text-base font-medium leading-[1.875em] text-foreground">
          説明の詳しさとふりがな表示を
          <br className="pc:hidden" />
          いつでも切り替えられます
        </p>
        <DifficultySelector
          currentLevel={level}
          labelStyle={{ fontSize: "16px" }}
          maintainScrollFromBottom
        />
        <RubyInlineToggle labelStyle={{ fontSize: "16px" }} />
      </div>
      <div className="absolute right-0 top-0 w-[121px] h-[128px]">
        <Image
          src="/images/readingbook_woman_green.png"
          alt=""
          width={121}
          height={128}
          className="object-contain"
        />
      </div>
    </div>
  );
}
