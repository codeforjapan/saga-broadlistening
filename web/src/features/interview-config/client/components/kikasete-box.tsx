import { SITE_NAME } from "@mirai-gikai/branding/site";
import { ArrowRight, Info } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { ServiceLogoRow } from "@/components/service-logo-row";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  KikaseteDisplay,
  KikaseteStart,
  KikaseteYourVoice,
} from "../../shared/utils/kikasete-start";
import { ExternalIdentityGuideNotice } from "./external-identity-guide-notice";
import { InterviewMeta } from "./interview-meta";

const CLOSED_LABEL = "ご意見の受付は終了しました";
const YOUR_VOICE_LABEL = "あなたの声を見る";

interface KikaseteBoxProps extends KikaseteDisplay {
  /** 問いかけ（例: 「若者支援について、あなたの経験や考えを聞かせてください」） */
  prompt: string;
  durationLabel: string | null;
  participantLabel: string | null;
  /**
   * card: 緑の枠で囲み、問いかけを見出しにする。
   * inline: ほかのカードの中に続けて置く（TOP のテーマカード）。枠も余白も付けず、問いかけは本文と同じ小さい文字にする
   */
  variant?: "card" | "inline";
  /** 狭い枠に置くとき。PCでも縦に積む */
  stacked?: boolean;
  /** ロゴの高さ。並べるほかのロゴ（TOP のテーマカードのみてみて）と大きさをそろえるとき */
  logoClassName?: string;
  className?: string;
}

/**
 * きかせてボックス。AIインタビューへの入口として、TOP のテーマカード・
 * 親施策ページ・回答一覧で同じものを使う（Epic #162 の共通ルール）。
 *
 * 枠は relative なので、カード全体をリンクにしている親（TOP のテーマカード）の
 * 疑似要素より手前に重なる。枠全体は「はじめる」（または「みんなの声を見る」）へのリンクで
 * （ボタンの疑似要素を枠いっぱいに広げる）、「あなたの声を見る」だけは
 * その手前に重ねて自分の遷移先を優先する。受付が終わってまとめの公開を待つあいだは、枠を押しても動かない。
 */
export function KikaseteBox({
  prompt,
  durationLabel,
  participantLabel,
  start,
  yourVoice,
  variant = "card",
  stacked = false,
  logoClassName = "h-6",
  className,
}: KikaseteBoxProps) {
  return (
    <section
      aria-label={`${SITE_NAME} きかせて`}
      className={cn(
        "theme-interview relative flex flex-col gap-4",
        !stacked && "md:flex-row md:items-center md:justify-between md:gap-6",
        variant === "card" &&
          "rounded-2xl border-2 border-decor bg-card p-4 md:px-5",
        className
      )}
    >
      <div className="flex flex-col gap-2">
        <ServiceLogoRow variant="kikasete" logoClassName={logoClassName} />
        {variant === "card" ? (
          <h3 className="text-base font-bold leading-normal md:text-lg">
            {prompt}
          </h3>
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {prompt}
          </p>
        )}
        <InterviewMeta
          durationLabel={durationLabel}
          participantLabel={participantLabel}
        />
      </div>

      <div
        className={cn(
          "flex flex-col gap-3.5",
          // アプリからの回答方法の案内は文が長いので、列の幅を決めない
          !stacked && start.kind !== "guide" && "md:w-55 md:shrink-0 md:gap-2"
        )}
      >
        <KikaseteStartAction start={start} />
        <YourVoiceLink yourVoice={yourVoice} />
      </div>
    </section>
  );
}

function KikaseteStartAction({ start }: { start: KikaseteStart }) {
  if (start.kind === "guide") {
    return <ExternalIdentityGuideNotice participation={start.participation} />;
  }
  if (start.kind === "closed") {
    return (
      <p className="rounded-full bg-muted px-3 py-3.5 text-center text-sm/5 font-bold text-muted-foreground">
        {CLOSED_LABEL}
      </p>
    );
  }

  return (
    <>
      {start.kind === "result" && (
        <p className="flex items-center justify-center gap-1 text-[13px] font-bold text-muted-foreground">
          <Info className="size-3.5 shrink-0" aria-hidden="true" />
          {/* ふりがなを付けると文が分かれるので、flex の項目を1つにまとめる */}
          <span>{CLOSED_LABEL}</span>
        </p>
      )}
      {/*
       * 疑似要素を枠（section）いっぱいに広げ、枠全体をクリックできるようにする。
       * 明るい緑に白い文字ではコントラストが足りないので、文字は濃い色にする
       */}
      <Button
        asChild
        className="h-12 w-full bg-decor px-6 text-foreground has-[>svg]:px-6 after:absolute after:inset-0"
      >
        <Link href={start.href as Route}>
          <span>
            {start.kind === "result" ? "みんなの声を見る" : "はじめる"}
          </span>
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </>
  );
}

function YourVoiceLink({ yourVoice }: { yourVoice: KikaseteYourVoice }) {
  if (yourVoice.kind === "hidden") {
    return null;
  }

  // 枠全体に広げたボタンより手前に重ねる。押せない文字を押しても、ボタンの遷移先は開かない
  const className = "relative z-10 self-center py-1.5 text-[13px]/5 font-bold";
  if (yourVoice.kind === "disabled") {
    return (
      <span className={cn(className, "text-muted-foreground/70")}>
        {YOUR_VOICE_LABEL}
        <span className="sr-only">（回答すると見られます）</span>
      </span>
    );
  }
  return (
    <Link
      href={yourVoice.href as Route}
      className={cn(
        className,
        "text-primary-accent underline underline-offset-4"
      )}
    >
      {YOUR_VOICE_LABEL}
    </Link>
  );
}
