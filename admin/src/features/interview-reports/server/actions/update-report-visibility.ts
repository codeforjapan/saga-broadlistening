"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { setReportVisibility } from "../services/set-report-visibility";

interface UpdateReportVisibilityParams {
  reportId: string;
  isPublic: boolean;
  billId: string;
  sessionId: string;
}

interface UpdateReportVisibilityResult {
  success: boolean;
  error?: string;
}

export async function updateReportVisibilityAction(
  params: UpdateReportVisibilityParams
): Promise<UpdateReportVisibilityResult> {
  const admin = await requireAdmin();

  const { reportId, isPublic, billId } = params;

  if (!reportId) {
    return {
      success: false,
      error: "レポートIDが必要です",
    };
  }

  try {
    const result = await setReportVisibility({
      reportId,
      isPublic,
      reviewedBy: admin.id,
    });
    if (!result.success) {
      return { success: false, error: result.error };
    }

    // Revalidate bill interview pages (reports are under interview config)
    revalidatePath(`/bills/${billId}`, "layout");
    revalidateTag("public-interview-reports");

    return { success: true };
  } catch (error) {
    console.error("Error updating report visibility:", error);
    return {
      success: false,
      error: "公開状態の更新に失敗しました",
    };
  }
}
