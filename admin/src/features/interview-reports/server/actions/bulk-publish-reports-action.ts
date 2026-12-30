"use server";

import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import {
  bulkPublishOpinions,
  countBulkPublishTargets,
} from "../repositories/interview-report-repository";
import { verifyConfigBelongsToBill } from "../services/verify-config-belongs-to-bill";

interface BulkPublishParams {
  configId: string;
  billId: string;
  maxModerationScore: number;
  minContentRichness: number;
}

interface BulkPublishResult {
  success: boolean;
  updatedCount?: number;
  error?: string;
}

export async function bulkPublishReportsAction(
  params: BulkPublishParams
): Promise<BulkPublishResult> {
  const admin = await requireAdmin();

  try {
    await verifyConfigBelongsToBill(params.configId, params.billId);
    const updatedCount = await bulkPublishOpinions({
      configId: params.configId,
      maxModerationScore: params.maxModerationScore,
      minContentRichness: params.minContentRichness,
      reviewedBy: admin.id,
    });

    revalidateTag("public-interview-reports");

    return { success: true, updatedCount };
  } catch (error) {
    console.error("Bulk publish failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "一括公開に失敗しました",
    };
  }
}

export async function countBulkPublishTargetsAction(
  params: BulkPublishParams
): Promise<{ success: boolean; count?: number; error?: string }> {
  await requireAdmin();

  try {
    await verifyConfigBelongsToBill(params.configId, params.billId);
    const count = await countBulkPublishTargets({
      configId: params.configId,
      maxModerationScore: params.maxModerationScore,
      minContentRichness: params.minContentRichness,
    });

    return { success: true, count };
  } catch (error) {
    console.error("Count bulk publish targets failed:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "対象件数の取得に失敗しました",
    };
  }
}
