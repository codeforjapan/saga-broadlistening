export type InterviewStartOutcome =
  | { ok: true }
  | {
      ok: false;
      error: string;
      /**
       * 前のセッションはアーカイブ済みで、画面の「再開する」が古くなっている。
       * 通信が切れたときは、読み込み直すとブラウザのエラーページになるので false にする
       * （「再開する」を押しても扉へ戻るだけで、もう一度話し直すこともできる）
       */
      needsRefresh: boolean;
    };

/**
 * 同意してインタビューを始めるまでの手順。匿名ユーザーの確立を待ってからセッションを作る。
 * はじめから話し直すときは、作る前に進行中のセッションをアーカイブする。
 */
export async function requestInterviewStart(steps: {
  ensureUser: () => Promise<string | undefined>;
  archive?: () => Promise<{ success: boolean; error?: string }>;
  start: () => Promise<{ success: true } | { success: false; error: string }>;
}): Promise<InterviewStartOutcome> {
  try {
    // AuthGate の匿名ログインより先に押されても始められるよう、確立を待つ（#228）
    if (!(await steps.ensureUser())) {
      return {
        ok: false,
        error:
          "接続を確認できませんでした。ページを再読み込みしてお試しください",
        needsRefresh: false,
      };
    }
    if (steps.archive) {
      const result = await steps.archive();
      if (!result.success) {
        return {
          ok: false,
          error: result.error || "やり直しに失敗しました",
          needsRefresh: false,
        };
      }
    }
    const result = await steps.start();
    return result.success
      ? { ok: true }
      : {
          ok: false,
          error: result.error,
          needsRefresh: steps.archive !== undefined,
        };
  } catch (cause) {
    console.error("Failed to start interview:", cause);
    return {
      ok: false,
      error:
        "インタビューを開始できませんでした。ページを再読み込みしてお試しください",
      needsRefresh: false,
    };
  }
}
