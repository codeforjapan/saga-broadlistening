import { SITE_NAME } from "@mirai-gikai/branding/site";
import type { ReactNode } from "react";
import { BarHeading } from "@/components/bar-heading";
import { ChikatServiceLogo } from "@/components/chikat-logo";
import { cn } from "@/lib/utils";

/** みてみて・きかせての紹介。ロゴ、小見出し、本文の順に縦に積む */
function ServiceIntro({
  variant,
  heading,
  children,
}: {
  variant: "mitemite" | "kikasete";
  heading: string;
  children: ReactNode;
}) {
  return (
    <div className="my-2 flex flex-col gap-2">
      <ChikatServiceLogo variant={variant} className="h-[42px] self-start" />
      <h3 className="text-xl font-bold leading-normal text-primary-accent">
        {/* 見出しごと囲むと書体まで変わるので、文字だけを緑にする */}
        <span
          className={cn(
            variant === "kikasete" && "theme-interview text-primary-accent"
          )}
        >
          {heading}
        </span>
      </h3>
      <p>{children}</p>
    </div>
  );
}

export function About() {
  return (
    <div className="py-10">
      <div className="flex flex-col gap-4">
        {/* ヘッダー */}
        <div className="flex flex-col gap-4">
          <h2 className="text-3xl font-bold leading-normal">
            {SITE_NAME}について
          </h2>
          <BarHeading as="p">知るきっかけと、話すきっかけを。</BarHeading>
        </div>

        {/* コンテンツ */}
        <div className="flex flex-col gap-4 text-base leading-[28px]">
          <p>
            {SITE_NAME}
            （チカット）は、佐賀市の取組をできるだけわかりやすく伝え、みなさんの日ごろの実感や考えを気軽に聞かせてもらうための、新しい広聴のしくみです。
          </p>
          <ServiceIntro variant="mitemite" heading="市の取組を知る。">
            市の今の取組を短くわかりやすく紹介。気になることや分からないことは、AIに質問してその場で確かめることもできます。
          </ServiceIntro>
          <ServiceIntro variant="kikasete" heading="意見を伝える。">
            AIが聞き役となって、あなたの経験や考えを少しずつ整理します。
          </ServiceIntro>
          <p>見るだけでも、話すだけでもかまいません。</p>
          <p>
            寄せられた声は、単に数を比べるのではなく、その背景にある理由や期待、困りごと、アイデアなどを論点として整理し、市政を考える材料にします。整理した結果は、みなさんにもわかりやすくお返ししていきます。
          </p>
          <p>
            {SITE_NAME}
            は、みなさんに使っていただきながら、より参加しやすいしくみへと育てていきます。
          </p>
        </div>
      </div>
    </div>
  );
}
