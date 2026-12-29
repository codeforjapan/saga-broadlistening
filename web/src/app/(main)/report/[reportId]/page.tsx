import type { Metadata } from "next";
import { ReportDetailPage } from "@/features/interview-report/server/components/report-detail-page";
import { getPublicReportById } from "@/features/interview-report/server/loaders/get-public-report-by-id";
import { resolveReportSubject } from "@/features/interview-report/shared/utils/public-report-display";
import { env } from "@/lib/env";
import { routes } from "@/lib/routes";

interface ReportDetailRouteProps {
  params: Promise<{
    reportId: string;
  }>;
  searchParams: Promise<{
    quote?: string | string[];
    mid?: string | string[];
  }>;
}

export async function generateMetadata({
  params,
}: ReportDetailRouteProps): Promise<Metadata> {
  const { reportId } = await params;
  // 本人が開いたときも公開中の声だけを使い、非公開の声の文をタイトルや OGP に出さない
  const data = await getPublicReportById(reportId);

  if (!data) {
    return { title: "声のまとめ" };
  }

  // 抽象テーマ型には施策がないため、テーマ名で代替する
  const billName = resolveReportSubject(data.bill, data.origin).name;

  const ogTitle = data.summary || `${billName} 声のまとめ`;
  const ogDescription = `${billName}に寄せられた声のまとめ`;
  const shareImageUrl = new URL(
    `/api/og/report?id=${reportId}`,
    env.webUrl
  ).toString();

  return {
    title: ogTitle,
    description: ogDescription,
    alternates: {
      canonical: routes.publicReport(reportId),
    },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      type: "article",
      images: [
        {
          url: shareImageUrl,
          alt: `${billName} のOGPイメージ`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: [shareImageUrl],
    },
  };
}

export default async function ReportDetailRoute({
  params,
  searchParams,
}: ReportDetailRouteProps) {
  const { reportId } = await params;
  const { quote, mid } = await searchParams;
  // 同一キーが複数指定されると配列になり得るため、先頭の値に正規化する。
  const quoteValue = Array.isArray(quote) ? quote[0] : quote;
  const midValue = Array.isArray(mid) ? mid[0] : mid;
  return (
    <ReportDetailPage
      reportId={reportId}
      highlightQuote={quoteValue}
      highlightMessageId={midValue}
    />
  );
}
