"use client";

import { ArrowRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { InterviewConsentNote } from "@/features/interview-session/client/components/interview-consent-note";
import { RestartConfirmDialog } from "@/features/interview-session/client/components/restart-confirm-dialog";
import { useStartInterview } from "@/features/interview-session/client/hooks/use-start-interview";
import type { LatestInterviewSession } from "@/features/interview-session/server/loaders/get-latest-interview-session";
import { routes } from "@/lib/routes";
import type { InterviewParticipationView } from "../../shared/types/interview-participation-view";
import type { InterviewTarget } from "../../shared/types/interview-target";
import { getInterviewChatLink } from "../../shared/utils/interview-links";
import {
  type KikaseteEntry,
  resolveKikaseteEntry,
} from "../../shared/utils/kikasete-entry";
import { ExternalIdentityGuideNotice } from "./external-identity-guide-notice";

interface KikaseteActionsProps {
  target: InterviewTarget;
  interviewConfigId: string;
  sessionInfo: LatestInterviewSession | null;
  participation: InterviewParticipationView;
  /** 中断後に「途中まで話した内容を保存しています」を添える */
  showSavedNote?: boolean;
}

/** ボタンの名前（同意文にも出す）と、かっこ書きの説明 */
const BUTTON_TEXT: Record<
  KikaseteEntry["kind"],
  { name: string; detail: string }
> = {
  new: { name: "話してみる", detail: "AIと対話をはじめる" },
  paused: { name: "再開する", detail: "AIと対話を再開" },
  answered: { name: "もう一度話してみる", detail: "新しく回答する" },
};

// 明るい緑に白い文字ではコントラストが足りないので、文字は濃い色にする
const MAIN_BUTTON_CLASS =
  "h-auto min-h-13 w-full bg-decor text-base whitespace-normal text-foreground";
const TEXT_LINK_CLASS = "my-2 min-h-11 text-primary-accent";

/**
 * 扉の「話してみる」まわり。未回答・中断後・2回目以降で出し分ける（#336）。
 * 同意の記録とセッションの作成はここで行い、チャットは最初の質問から始める。
 * 扉の2か所に置く。Server Action は順に実行され、進行中のセッションがあれば作り直さないので、
 * 両方を続けて押してもセッションは1件になる。
 */
export function KikaseteActions({
  target,
  interviewConfigId,
  sessionInfo,
  participation,
  showSavedNote = false,
}: KikaseteActionsProps) {
  const router = useRouter();
  const chatLink = getInterviewChatLink(target) as Route;
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  const { start, isPending, error } = useStartInterview({
    interviewConfigId,
    target,
    onStarted: () => router.push(chatLink),
  });

  if (participation.kind === "guide") {
    return <ExternalIdentityGuideNotice participation={participation} />;
  }

  const entry = resolveKikaseteEntry(sessionInfo);
  const { name, detail } = BUTTON_TEXT[entry.kind];
  const buttonLabel = (
    <>
      {/* 幅が足りないときは、かっこの前だけで折り返す */}
      <span className="break-keep">
        {name}
        <wbr />（{detail}）
      </span>
      <ArrowRight className="size-5" aria-hidden="true" />
    </>
  );

  return (
    <div className="flex flex-col items-center">
      {entry.kind === "paused" ? (
        <>
          {showSavedNote && (
            <p className="mb-3 text-sm font-bold">
              途中まで話した内容を保存しています
            </p>
          )}
          <Button asChild className={MAIN_BUTTON_CLASS}>
            <Link href={chatLink}>{buttonLabel}</Link>
          </Button>
          <Button
            type="button"
            variant="link"
            className={TEXT_LINK_CLASS}
            onClick={() => setShowRestartConfirm(true)}
          >
            はじめから話し直す
          </Button>
          <RestartConfirmDialog
            open={showRestartConfirm}
            onOpenChange={setShowRestartConfirm}
            onConfirm={() =>
              start({
                archiveSessionId: entry.sessionId,
                onFailed: () => setShowRestartConfirm(false),
              })
            }
            isLoading={isPending}
          />
        </>
      ) : (
        <Button
          type="button"
          className={MAIN_BUTTON_CLASS}
          disabled={isPending}
          onClick={() => start()}
        >
          {isPending ? "準備しています…" : buttonLabel}
        </Button>
      )}
      {entry.kind === "answered" && (
        <Button asChild variant="link" className={TEXT_LINK_CLASS}>
          <Link href={routes.publicReport(entry.reportId) as Route}>
            あなたの声（前回の回答）を見る
          </Link>
        </Button>
      )}
      <InterviewConsentNote
        buttonName={name}
        contentName="このページの内容"
        className={entry.kind === "new" ? "mt-2.5 self-start" : "self-start"}
      />
      {error && (
        <p role="alert" className="mt-2 self-start text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
