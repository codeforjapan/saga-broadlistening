import "server-only";

import { cache } from "react";
import { getChatSupabaseUserId } from "@/features/chat/server/utils/supabase-server";
import { findLatestUserReportId } from "../repositories/interview-report-repository";

/**
 * 閲覧中の利用者が、その意見募集に送った最新の意見のID（公開・非公開を問わない）。
 * 利用者がいない・回答していなければ null。
 */
export const getLatestUserReportId = cache(
  async (interviewConfigId: string): Promise<string | null> => {
    const userId = await getChatSupabaseUserId();
    if (!userId) return null;
    return findLatestUserReportId(interviewConfigId, userId);
  }
);
