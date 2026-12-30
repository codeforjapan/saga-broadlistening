import "server-only";

import { getChatSupabaseUserId } from "@/features/chat/server/utils/supabase-server";
import { isSessionOwner } from "@/features/interview-session/shared/utils/ownership-check";
import type { InterviewReport } from "../../shared/types";
import {
  getReportOrigin,
  type ReportOrigin,
} from "../../shared/utils/public-report-display";
import { findReportWithSessionById } from "../repositories/interview-report-repository";

type OwnReport = InterviewReport & {
  /** 意見が寄せられた対象（施策・テーマ） */
  origin: ReportOrigin;
  /** 意見を寄せた意見募集（テーマ）のID */
  interview_config_id: string;
  /** 意見を寄せた利用者（＝いま開いている本人）のID */
  user_id: string;
  /** テーマが会話ログ（会話の原文）を公開する設定か（#278） */
  chatLogPublic: boolean;
};

/**
 * 本人が送った意見と関連情報を、意見IDから取得する。公開・確認待ち・非公開は問わない。
 * 本人でなければ null。だれでも開ける意見の詳細（/report/[reportId]）でも本人かどうかを
 * 確かめるのに使うので、ログインしていない・本人でないことはエラーとして記録しない
 */
export async function getOwnReportById(
  reportId: string,
  getUserId: () => Promise<string | null> = getChatSupabaseUserId
): Promise<OwnReport | null> {
  const userId = await getUserId();

  if (!userId) {
    return null;
  }

  let report: Awaited<ReturnType<typeof findReportWithSessionById>>;
  try {
    report = await findReportWithSessionById(reportId);
  } catch (error) {
    console.error("Failed to fetch opinion:", error);
    return null;
  }

  // セッション情報を取得
  const session = report.interview_sessions;

  if (!session) {
    console.error("Session not found for opinion");
    return null;
  }

  if (!isSessionOwner(session.user_id, userId)) {
    return null;
  }

  // 意見の起点（施策・テーマ）を取得。抽象テーマ型では施策IDが null になる
  const origin = getReportOrigin(session);
  if (!origin) {
    console.error("Interview config not found for interview session");
    return null;
  }

  // 意見データを返す
  const { interview_sessions: _, ...reportData } = report;
  return {
    ...reportData,
    origin,
    interview_config_id: session.interview_config_id,
    user_id: userId,
    chatLogPublic: session.interview_configs?.chat_log_public === true,
  };
}
