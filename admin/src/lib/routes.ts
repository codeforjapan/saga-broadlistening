/**
 * admin アプリの内部ルート定義
 *
 * app/ ディレクトリの page.tsx と 1:1 対応する。
 * Link href や router.push には必ずこのファイルの関数を使うこと。
 * 新しいページを追加したらここにもルートを追加し、テストを通すこと。
 */

import type { OAuthConsentNotice } from "@/features/mcp/shared/utils/oauth-consent";

// ── 静的ルート ──────────────────────────────────────
export const routes = {
  login: () => "/login" as const,
  bills: () => "/bills" as const,
  billNew: () => "/bills/new" as const,
  admins: () => "/admins" as const,
  publicChatSettings: () => "/chats" as const,
  publicChatPrompts: () => "/chats/prompts" as const,
  tags: () => "/tags" as const,
  interviews: () => "/interviews" as const,
  interviewPrompts: () => "/interviews/prompts" as const,
  interviewNew: () => "/interviews/new" as const,
  /** 施策のページから作成するとき。その施策を紐づけた状態で始める */
  interviewNewForPolicy: (policyId: string) =>
    `/interviews/new?policyId=${policyId}` as const,
  interviewOpinionBackfill: () => "/interview-opinion-backfill" as const,
  userTopicAnalysisAll: () => "/user-topic-analysis" as const,
  /** admin MCP の OAuth 同意画面。error は理由のコード（OAuthConsentNotice） */
  oauthConsent: (authorizationId: string, error?: OAuthConsentNotice) =>
    `/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}${
      error ? `&error=${encodeURIComponent(error)}` : ""
    }` as const,

  // ── 意見募集（テーマ単位。施策に紐づかない抽象テーマ型もここで編集する） ──
  interviewEdit: (configId: string) => `/interviews/${configId}/edit` as const,
  interviewUserTopicAnalysis: (configId: string) =>
    `/interviews/${configId}/user-topic-analysis` as const,
  /** summaryId を渡すと、その版を開いた状態にする */
  interviewVoiceSummary: (configId: string, summaryId?: string) =>
    summaryId
      ? (`/interviews/${configId}/voice-summary?summaryId=${summaryId}` as const)
      : (`/interviews/${configId}/voice-summary` as const),

  // ── 施策配下 ──────────────────────────────────────
  billEdit: (billId: string) => `/bills/${billId}/edit` as const,
  billContentsEdit: (billId: string) =>
    `/bills/${billId}/contents/edit` as const,
  billUserTopicAnalysis: (billId: string) =>
    `/bills/${billId}/user-topic-analysis` as const,

  // インタビュー
  billInterview: (billId: string) => `/bills/${billId}/interview` as const,

  // レポート（インタビュー設定配下）
  billReports: (billId: string, configId: string) =>
    `/bills/${billId}/interview/${configId}/reports` as const,
  billReportsSearch: (billId: string, configId: string) =>
    `/bills/${billId}/interview/${configId}/reports/search` as const,
  billReportDetail: (billId: string, configId: string, sessionId: string) =>
    `/bills/${billId}/interview/${configId}/reports/${sessionId}` as const,

  // トピック解析（インタビュー設定配下）
  billTopicAnalysis: (billId: string, configId: string) =>
    `/bills/${billId}/interview/${configId}/topic-analysis` as const,
  billTopicAnalysisDetail: (
    billId: string,
    configId: string,
    versionId: string
  ) =>
    `/bills/${billId}/interview/${configId}/topic-analysis/${versionId}` as const,
} as const;
