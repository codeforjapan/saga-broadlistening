import "server-only";

import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { HomeTextLink } from "@/components/home-text-link";
import { KikasetePageLayout } from "@/components/layouts/kikasete-page-layout";
import { PublicSettingToggle } from "../../client/components/public-setting-toggle";
import { ChatLogSection } from "../../shared/components/chat-log-section";
import {
  type ReportSubject,
  resolveReportSubject,
} from "../../shared/utils/public-report-display";
import { formatDateTime } from "../../shared/utils/report-utils";
import { updatePublicSetting } from "../actions/update-public-setting";
import { getOwnReportsByReportId } from "../loaders/get-own-reports-by-report-id";
import { getPublicReportById } from "../loaders/get-public-report-by-id";

interface ReportDetailPageProps {
  reportId: string;
  /** 引用元の逐語テキスト。会話ログ内の該当箇所を太字表示する。 */
  highlightQuote?: string;
  /** ハイライト対象のメッセージID。指定したメッセージ内のみ太字化し、無関係なメッセージは対象外にする。 */
  highlightMessageId?: string;
}

/**
 * 意見の詳細（/report/[reportId]、#342）。開いた人で表示を分ける。
 *
 * - 本人: 「あなたの声のまとめ」。同じテーマに送った声をすべて並べ、1件ごとに公開設定を変えられる
 * - ほかの人: 「声のまとめ」。公開中のその1件だけを出す
 */
export async function ReportDetailPage({
  reportId,
  highlightQuote,
  highlightMessageId,
}: ReportDetailPageProps) {
  const own = await getOwnReportsByReportId(reportId);

  if (own) {
    return (
      <ReportDetailLayout
        heading="あなたの声のまとめ"
        subject={resolveReportSubject(own.bill, own.origin)}
      >
        {/* 非公開の声もあるので、ふりがなの外部サービスに送らない。公開設定の入力欄も消えないようにする */}
        <ul data-no-ruby className="flex flex-col gap-4">
          {own.reports.map((report) => (
            <li key={report.id}>
              <VoiceCard
                text={report.final_text}
                sentAt={report.created_at}
                sentAtId={`sent-at-${report.id}`}
              >
                <div className="-mt-2.5 mb-4 border-b border-border md:-mt-1.5">
                  <PublicSettingToggle
                    initialIsPublic={report.is_public_by_user}
                    chatLogPublic={own.chatLogPublic}
                    voiceLabelId={`sent-at-${report.id}`}
                    save={updatePublicSetting.bind(
                      null,
                      report.interview_session_id
                    )}
                  />
                </div>
              </VoiceCard>
            </li>
          ))}
        </ul>
      </ReportDetailLayout>
    );
  }

  const report = await getPublicReportById(reportId);

  if (!report) {
    notFound();
  }

  return (
    <ReportDetailLayout
      heading="声のまとめ"
      subject={resolveReportSubject(report.bill, report.origin)}
    >
      <VoiceCard text={report.final_text} sentAt={report.created_at} />
      <ChatLogSection
        messages={report.messages}
        highlightQuote={highlightQuote}
        highlightMessageId={highlightMessageId}
      />
    </ReportDetailLayout>
  );
}

interface ReportDetailLayoutProps {
  heading: string;
  /** 声が寄せられた対象。「戻る」の行き先と「テーマ：…」に使う */
  subject: ReportSubject;
  children: ReactNode;
}

function ReportDetailLayout({
  heading,
  subject,
  children,
}: ReportDetailLayoutProps) {
  return (
    <KikasetePageLayout backHref={subject.href}>
      <h1 className="mt-3 text-[22px] font-bold leading-normal md:text-[26px]">
        {heading}
      </h1>
      <p className="mt-1 text-sm font-bold leading-normal text-primary-accent">
        テーマ：{subject.name}
      </p>
      <div className="mt-5 flex flex-col gap-8 md:mt-6.5">{children}</div>
      <HomeTextLink className="mx-auto mt-6 w-fit md:mt-7" />
    </KikasetePageLayout>
  );
}

interface VoiceCardProps {
  /** 本人が確認して送った、まとめの文章 */
  text: string;
  sentAt: string;
  sentAtId?: string;
  /** 文章の上に置く公開設定。本人にだけ出す */
  children?: ReactNode;
}

function VoiceCard({ text, sentAt, sentAtId, children }: VoiceCardProps) {
  return (
    <article className="rounded-2xl border-2 border-decor px-4 pt-5 pb-3.5 md:px-7 md:pt-6 md:pb-4.5">
      {children}
      {/* 前の形式の声は、番号付きの行に分かれている */}
      <p className="text-base leading-[1.85] whitespace-pre-line wrap-anywhere md:text-[17px]">
        {text}
      </p>
      <time
        id={sentAtId}
        dateTime={sentAt}
        className="mt-3 block text-right text-[13px] text-muted-foreground"
      >
        {formatDateTime(sentAt)}
      </time>
    </article>
  );
}
