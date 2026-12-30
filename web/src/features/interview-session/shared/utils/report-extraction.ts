import { normalizeLegacyReport } from "@mirai-gikai/shared/interview-report/normalize-legacy-report";
import { type InterviewReportData, interviewReportSchema } from "../schemas";

/**
 * 保存済みの report を今の形にそろえて検証する。提出できない report は null。
 * 画面に出すまとめと提出するまとめの両方がこれを使い、
 * 回答者が確認した文章と違うものが提出されないようにする
 */
export function parseStoredReport(
  rawReport: unknown
): InterviewReportData | null {
  const result = interviewReportSchema.safeParse(
    normalizeLegacyReport(rawReport)
  );
  return result.success ? result.data : null;
}

/**
 * メッセージからレポートを抽出する
 */
export function extractReportFromMessage(
  content: string
): InterviewReportData | null {
  try {
    return parseStoredReport(JSON.parse(content)?.report);
  } catch (e) {
    // JSONでない場合は無視
    console.error("Failed to parse report from message content", content, e);
  }
  return null;
}
