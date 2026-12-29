import "server-only";

import { SITE_NAME } from "@mirai-gikai/branding/site";
import { ArrowRight } from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PublicSettingToggle } from "@/features/interview-report/client/components/public-setting-toggle";
import { routes } from "@/lib/routes";
import { updatePublicSetting } from "../actions/update-public-setting";
import { getInterviewReportById } from "../loaders/get-interview-report-by-id";

interface ReportCompletePageProps {
  reportId: string;
}

/** 送信完了（#341）。お礼を伝え、公開設定の切り替えと次の行き先を出す */
export async function ReportCompletePage({
  reportId,
}: ReportCompletePageProps) {
  // 完了ページなので、所有者のみが閲覧できるように制限する
  const report = await getInterviewReportById(reportId, { onlyOwner: true });

  if (!report) {
    notFound();
  }

  return (
    // 本文の地（main の薄青グレー）が下に見えないよう、main と同じ高さまで白くする
    <div className="theme-interview flex min-h-[inherit] flex-col items-center bg-background px-4 pt-28 pb-12 text-center md:pt-13">
      <Image
        src="/illustrations/chikat-check.png"
        alt=""
        width={240}
        height={154}
        priority
        className="h-auto w-45 md:w-60"
      />

      <h1 className="mt-6 text-[22px] font-bold leading-normal md:mt-8.5 md:text-[28px]">
        あなたの声が届きました！
      </h1>
      <p className="mt-3 text-[15px] font-bold leading-[1.75] md:mt-4 md:text-lg md:leading-[1.75]">
        ちかっと話してくれて、
        <br />
        ありがとうございます。
      </p>
      <p className="mt-2.5 text-[13px] leading-[1.85] md:mt-4 md:text-[15px] md:leading-[1.8]">
        何気ない日々の気づきも、これからの
        <br />
        佐賀市を考える大切なヒントになります。
      </p>
      <div className="mt-5 h-px w-55 bg-decor md:mt-5.5 md:w-80" />
      <p className="mt-6 text-[13px] leading-[1.85] md:mt-7.5 md:text-[15px] md:leading-[1.8]">
        集まったみんなの声も、
        <br />
        このサイトで紹介していきます。
      </p>

      <div className="mt-5 rounded-2xl border border-border px-4 md:mt-6">
        <PublicSettingToggle
          initialIsPublic={report.is_public_by_user}
          chatLogPublic={report.chatLogPublic}
          save={updatePublicSetting.bind(null, report.interview_session_id)}
        />
      </div>

      <Button
        asChild
        className="mt-9 w-full bg-decor text-base text-foreground md:mt-10 md:max-w-96"
      >
        <Link href={routes.publicReport(reportId) as Route}>
          自分の声を見てみる
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
      <Link
        href={routes.home() as Route}
        className="mt-1.5 flex h-11 items-center px-2 text-[15px] font-bold text-primary-accent underline underline-offset-4 md:mt-2.5 md:text-base"
      >
        {SITE_NAME}トップに戻る
      </Link>
    </div>
  );
}
