import "server-only";

import { shouldDisplayPublicReports } from "@mirai-gikai/shared/report-publication/auto-publish";
import { cache } from "react";
import type { InterviewMessage } from "@/features/interview-session/shared/types";
import type { InterviewReport } from "../../shared/types";
import {
  getReportOrigin,
  type ReportOrigin,
  type ReportSubjectBill,
} from "../../shared/utils/public-report-display";
import {
  countPublicOpinionsByInterviewConfigId,
  findBillWithContentById,
  findMessagesBySessionId,
  findPublicReportWithSessionById,
} from "../repositories/interview-report-repository";

export type PublicReportData = InterviewReport & {
  /** 意見が寄せられた対象（施策・テーマ） */
  origin: ReportOrigin;
  /** 紐づく公開済み施策。抽象テーマ型では null */
  bill: ReportSubjectBill;
  /**
   * 会話ログ。テーマが会話ログを公開しない設定（#278）なら空にし、
   * 画面にもページのデータにも会話の原文を含めない
   */
  messages: InterviewMessage[];
};

/**
 * 公開意見をIDから取得（認証不要）
 * 公開条件: review_status = 'published' で、テーマが下書き（draft）でないこと
 * React cache()でリクエスト内のDB呼び出しを重複排除
 */
export const getPublicReportById = cache(
  async (reportId: string): Promise<PublicReportData | null> => {
    // 公開条件を満たさない場合（非公開・終了した意見募集配下など）は null が返る。
    // インフラ障害等の場合は repository が throw し、ここでは捕捉せず伝播させる。
    const report = await findPublicReportWithSessionById(reportId);
    if (!report) {
      return null;
    }

    const session = report.interview_sessions;
    if (!session) {
      return null;
    }

    const origin = getReportOrigin(session);
    if (!origin) {
      return null;
    }

    let publicOpinionCount: number;
    try {
      publicOpinionCount = await countPublicOpinionsByInterviewConfigId(
        session.interview_config_id
      );
    } catch (error) {
      console.error("Failed to count public opinions:", error);
      return null;
    }
    if (!shouldDisplayPublicReports(publicOpinionCount)) {
      return null;
    }

    const [bill, messages] = await Promise.all([
      // 抽象テーマ型では施策がないので取得しない
      origin.policyId ? findBillWithContentById(origin.policyId) : null,
      session.interview_configs?.chat_log_public === true
        ? findMessagesBySessionId(report.interview_session_id)
        : [],
    ]);

    const { interview_sessions: _, ...reportData } = report;

    return {
      ...reportData,
      origin,
      bill,
      messages,
    };
  }
);
