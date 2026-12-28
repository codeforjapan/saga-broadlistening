import { SITE_NAME } from "@mirai-gikai/branding/site";
import {
  ArrowRight,
  CircleAlert,
  Clock,
  Landmark,
  Lock,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ServiceLogoRow } from "@/components/service-logo-row";
import { Button } from "@/components/ui/button";
import type { LatestInterviewSession } from "@/features/interview-session/server/loaders/get-latest-interview-session";
import { routes } from "@/lib/routes";
import type { InterviewConfig } from "../../server/loaders/get-interview-config";
import type { InterviewParticipationView } from "../../shared/types/interview-participation-view";
import type { InterviewTarget } from "../../shared/types/interview-target";
import { formatEstimatedDuration } from "../../shared/utils/format-estimated-duration";
import { describePublicScope } from "../../shared/utils/kikasete-entry";
import { KikaseteActions } from "./kikasete-actions";

interface KikasetePageProps {
  target: InterviewTarget;
  interviewConfig: NonNullable<InterviewConfig>;
  sessionInfo: LatestInterviewSession | null;
  participation: InterviewParticipationView;
  /** テーマにつながる親施策。なければ「佐賀市の取り組みについて詳しく」を出さない */
  policyId: string | null;
}

/**
 * きかせての扉（/interviews/[slug]、#336・デザイン K01・K02・K08）。
 * TOP・みてみての「はじめる」はここに来る。対話の前に知っておいてほしいことを伝え、
 * ボタンを押したときにこのページの内容と規約への同意を取る。
 */
export function KikasetePage({
  target,
  interviewConfig,
  sessionInfo,
  participation,
  policyId,
}: KikasetePageProps) {
  const description = interviewConfig.description?.trim();
  const duration = formatEstimatedDuration(interviewConfig.estimated_duration);
  const actionProps = {
    target,
    interviewConfigId: interviewConfig.id,
    sessionInfo,
    participation,
  };

  return (
    // 本文の地（main の薄青グレー）が下に見えないよう、main と同じ高さまで白くする
    <div className="theme-interview min-h-[inherit] bg-background px-4 pt-24 pb-12 md:pt-6 md:pb-18">
      <div className="mx-auto max-w-[640px]">
        <ServiceLogoRow
          variant="kikasete"
          logoClassName="h-10 md:h-12"
          className="md:justify-between"
        />

        <hgroup className="mt-6 text-center md:mt-9">
          <h1 className="text-[22px] font-bold leading-normal break-keep md:text-[28px]">
            あなたの声を
            <wbr />
            聞かせてください
          </h1>
          <p className="mt-1 text-[17px] font-bold leading-normal text-primary md:text-xl">
            ちかっと話してみませんか？
          </p>
        </hgroup>

        {description && (
          <p className="mt-5 text-base leading-[1.9] whitespace-pre-line md:mt-6 md:text-[17px]">
            {description}
          </p>
        )}

        <div className="mt-6 md:mt-7">
          <KikaseteActions {...actionProps} showSavedNote />
        </div>

        <div
          aria-hidden="true"
          className="mx-auto my-5 h-px w-[70%] bg-decor md:my-7"
        />

        <ul>
          {duration && <Notice icon={Clock}>所要時間は{duration}</Notice>}
          <Notice icon={Landmark}>
            いただいた声は、佐賀市の取り組みを考える参考にします
          </Notice>
          <Notice icon={Lock}>
            {describePublicScope(interviewConfig.chat_log_public)}
          </Notice>
          <Notice icon={CircleAlert}>
            AIが自動で応答します。回答に誤りが含まれる場合があります。
          </Notice>
        </ul>

        <div className="mt-7 flex flex-col gap-4 md:mt-8">
          <KikaseteActions {...actionProps} />
          {policyId && (
            <Button
              asChild
              variant="outline"
              className="w-full border-decor text-base text-primary-accent"
            >
              <Link href={routes.billDetail(policyId) as Route}>
                佐賀市の取り組みについて詳しく
                <ArrowRight className="size-4.5" aria-hidden="true" />
              </Link>
            </Button>
          )}
          <Link
            href={routes.home() as Route}
            className="flex h-11 items-center self-center px-2 text-[15px] font-bold text-primary-accent underline underline-offset-4"
          >
            {SITE_NAME}トップに戻る
          </Link>
        </div>
      </div>
    </div>
  );
}

/** 対話の前に知っておいてほしいこと1件 */
function Notice({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3.5 py-2.5 md:py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-primary md:size-10">
        <Icon className="size-4 md:size-4.5" aria-hidden="true" />
      </span>
      <span className="text-[15px] font-bold leading-[1.6] md:text-[17px]">
        {children}
      </span>
    </li>
  );
}
