import { normalizeLegacyReport } from "@mirai-gikai/shared/interview-report/normalize-legacy-report";
import type { InterviewReportViewData } from "./schemas";

/**
 * AI のまとめから、回答者に見せる分だけを取り出す。見せる本文が無ければ null
 */
export function toReportViewData(
  report: { final_text?: string | null } | null | undefined
): InterviewReportViewData | null {
  return report?.final_text ? { final_text: report.final_text } : null;
}

/**
 * JSONとして保存されたメッセージをパースして、textとreportとquickRepliesに分離する
 *
 * question_id の抽出規約はDB側の extract_assistant_question_id 関数
 * （supabase/migrations/20260710100000_add_get_question_answer_counts.sql）
 * と同期を保つこと
 */
export function parseMessageContent(content: string): {
  text: string;
  report: InterviewReportViewData | null;
  quickReplies: string[];
  questionId: string | null;
  topicTitle: string | null;
} {
  try {
    const parsed = JSON.parse(content);
    if (typeof parsed === "object" && parsed !== null && "text" in parsed) {
      const questionId =
        typeof parsed.question_id === "string" && parsed.question_id
          ? parsed.question_id
          : typeof parsed.questionId === "string" && parsed.questionId
            ? parsed.questionId
            : null;
      const quickReplies = Array.isArray(parsed.quick_replies)
        ? parsed.quick_replies.filter(
            (r: unknown): r is string => typeof r === "string" && r.length > 0
          )
        : [];
      const topicTitle =
        typeof parsed.topic_title === "string" && parsed.topic_title
          ? parsed.topic_title
          : null;

      return {
        text: parsed.text ?? "",
        // 旧メッセージの report は、今の形にそろえてから読む
        report: toReportViewData(
          normalizeLegacyReport(
            parsed.report
          ) as Partial<InterviewReportViewData> | null
        ),
        quickReplies,
        questionId,
        topicTitle,
      };
    }
  } catch {
    // JSONでない場合はそのままテキストとして扱う
  }
  return {
    text: content,
    report: null,
    quickReplies: [],
    questionId: null,
    topicTitle: null,
  };
}
