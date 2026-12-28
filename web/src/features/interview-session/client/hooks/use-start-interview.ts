"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ensureAnonymousSupabaseUser } from "@/features/chat/client/utils/ensure-anonymous-supabase-user";
import {
  type InterviewTarget,
  previewCredentialOf,
} from "@/features/interview-config/shared/types/interview-target";
import { archiveInterviewSession } from "../../server/actions/archive-interview-session";
import { startInterviewSession } from "../../server/actions/start-interview-session";
import { requestInterviewStart } from "../utils/request-interview-start";

interface UseStartInterviewParams {
  interviewConfigId: string;
  target: InterviewTarget;
  /** セッションができたあとの画面の切り替え */
  onStarted: () => void;
}

interface StartOptions {
  /** はじめから話し直すとき、先にアーカイブするセッション */
  archiveSessionId?: string;
  onFailed?: () => void;
}

/**
 * 同意を記録してインタビューを始める（扉のボタンと、施策のチャットの開始画面で使う）。
 * isPending は、次の画面が出るまで true のままにする。
 */
export function useStartInterview({
  interviewConfigId,
  target,
  onStarted,
}: UseStartInterviewParams) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const start = ({ archiveSessionId, onFailed }: StartOptions = {}) => {
    // 職員プレビューは、参加条件と募集状態を問わずに始められる
    const preview = previewCredentialOf(target);
    setError(null);
    startTransition(async () => {
      const outcome = await requestInterviewStart({
        ensureUser: ensureAnonymousSupabaseUser,
        archive: archiveSessionId
          ? () => archiveInterviewSession(archiveSessionId, preview)
          : undefined,
        start: () => startInterviewSession(interviewConfigId, preview),
      });
      // await のあとの更新は、包み直さないと isPending に含まれない
      startTransition(() => {
        if (outcome.ok) {
          onStarted();
          return;
        }
        setError(outcome.error);
        onFailed?.();
        if (outcome.needsRefresh) router.refresh();
      });
    });
  };

  return { start, isPending, error };
}
