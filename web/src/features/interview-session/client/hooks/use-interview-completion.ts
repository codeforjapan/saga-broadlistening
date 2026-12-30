"use client";

import { useState } from "react";
import { getInterviewReportCompleteLink } from "@/features/interview-config/shared/utils/interview-links";
import { callCompleteApi } from "../utils/interview-api-client";

interface UseInterviewCompletionProps {
  sessionId: string;
  /** 職員プレビューからの完了に添える資格情報 */
  preview?: { policyId: string; token: string };
}

/**
 * インタビュー完了処理を管理するフック
 */
export function useInterviewCompletion({
  sessionId,
  preview,
}: UseInterviewCompletionProps) {
  const [isCompleting, setIsCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);

  const handleSubmit = async (isPublic: boolean) => {
    setIsCompleting(true);
    setCompleteError(null);
    try {
      // 公開を選んだら、二次利用（オープンデータとしての第三者提供）の同意も送る。
      // TODO(#351): 告知は STEP 3 からなくなった（#340）。この同意を送り続けるか決める
      const result = await callCompleteApi({
        sessionId,
        isPublic,
        isDataReuseConsented: isPublic,
        preview,
      });
      const reportId = result.report?.id;
      if (reportId) {
        window.location.href = getInterviewReportCompleteLink(reportId);
      }
      // 画面遷移するまで isCompleting を true のままにする
    } catch (err) {
      setCompleteError(
        err instanceof Error ? err.message : "Failed to complete interview"
      );
      setIsCompleting(false);
    }
  };

  return {
    isCompleting,
    completeError,
    handleSubmit,
  };
}
