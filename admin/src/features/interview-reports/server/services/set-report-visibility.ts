import "server-only";

import {
  findReportForVisibilityCheck,
  updateReportVisibility,
} from "../repositories/interview-report-repository";

export type SetReportVisibilityResult =
  | { success: true }
  | { success: false; error: string };

/**
 * 回答の管理者公開・非公開を切り替える。
 * 本人が非公開にしている回答は公開できない。
 */
export async function setReportVisibility(params: {
  reportId: string;
  isPublic: boolean;
  reviewedBy: string | null;
}): Promise<SetReportVisibilityResult> {
  const { reportId, isPublic, reviewedBy } = params;

  if (isPublic) {
    const report = await findReportForVisibilityCheck(reportId);
    if (!report?.is_public_by_user) {
      return {
        success: false,
        error: "ユーザーが非公開に設定しているため、管理者公開に変更できません",
      };
    }
  }

  await updateReportVisibility(reportId, isPublic, reviewedBy);
  return { success: true };
}
