import {
  parseMessageContent,
  toReportViewData,
} from "../../shared/message-utils";
import type { InterviewReportViewData } from "../../shared/schemas";

// Re-export from shared for backwards compatibility
export { parseMessageContent, toReportViewData };
export { buildMessagesForApi } from "../../shared/utils/message-builders";

/**
 * 会話メッセージの型定義
 */
export type ConversationMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  report?: InterviewReportViewData | null;
  quickReplies?: string[];
  questionId?: string | null;
  topicTitle?: string | null;
};
