import type { LatestInterviewSession } from "@/features/interview-session/server/loaders/get-latest-interview-session";

/** 扉（/interviews/[slug]）の表示の出し分け */
export type KikaseteEntry =
  /** 未回答 */
  | { kind: "new" }
  /** 「保存して中断」したあと。進行中のセッションが残っている */
  | { kind: "paused"; sessionId: string }
  /** 回答済み（2回目以降） */
  | { kind: "answered"; reportId: string };

export function resolveKikaseteEntry(
  session: LatestInterviewSession | null
): KikaseteEntry {
  if (session?.status === "active") {
    return { kind: "paused", sessionId: session.id };
  }
  if (session?.status === "completed" && session.reportId) {
    return { kind: "answered", reportId: session.reportId };
  }
  return { kind: "new" };
}

/**
 * 扉の注意事項のうち、公開される範囲。
 * 会話の原文も公開するテーマ（chat_log_public）では「まとめのみ」と書かない。
 */
export function describePublicScope(chatLogPublic: boolean): string {
  return chatLogPublic
    ? "公開を許可すると、「声のまとめ」とAIとの会話の原文が掲載されることがあります"
    : "公開は、あなたが確認した「声のまとめ」のみです";
}
