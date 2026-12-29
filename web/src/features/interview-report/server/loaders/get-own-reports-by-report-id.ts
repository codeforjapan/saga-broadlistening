import "server-only";

import {
  findBillWithContentById,
  findUserReportsByInterviewConfigId,
} from "../repositories/interview-report-repository";
import { getOwnReportById } from "./get-own-report-by-id";

/**
 * 開いた声が本人のものなら、同じテーマに本人が送った声を新しい順にすべて返す。
 * 本人でなければ null。URL の reportId は「どのテーマの、誰の声か」を知る入口として使う（#342）
 */
export async function getOwnReportsByReportId(
  reportId: string,
  getUserId?: () => Promise<string | null>
) {
  const report = await getOwnReportById(reportId, getUserId);
  if (!report) {
    return null;
  }

  const { origin, chatLogPublic } = report;
  const [bill, reports] = await Promise.all([
    // 抽象テーマ型では施策がないので取得しない
    origin.policyId ? findBillWithContentById(origin.policyId) : null,
    findUserReportsByInterviewConfigId(
      report.interview_config_id,
      report.user_id
    ),
  ]);

  return { origin, bill, chatLogPublic, reports };
}
