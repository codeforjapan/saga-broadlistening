import "server-only";

import {
  createMcpHandler,
  experimental_withMcpAuth as withMcpAuth,
} from "mcp-handler";
import { MCP_RESOURCE_METADATA_PATH } from "./oauth-metadata";
import { registerAiPromptsTools } from "./tools/register-ai-prompts-tools";
import { registerBillsTools } from "./tools/register-bills-tools";
import { registerInterviewConfigTools } from "./tools/register-interview-config-tools";
import { registerInterviewMetricsTools } from "./tools/register-interview-metrics-tools";
import { registerInterviewReportsTools } from "./tools/register-interview-reports-tools";
import { registerPreviewTools } from "./tools/register-preview-tools";
import { registerPublicChatSettingsTools } from "./tools/register-public-chat-settings-tools";
import { registerTagsTools } from "./tools/register-tags-tools";
import { registerTopicAnalysisTools } from "./tools/register-topic-analysis-tools";
import { registerUserTopicAnalysisTools } from "./tools/register-user-topic-analysis-tools";
import { registerVoiceSummaryTools } from "./tools/register-voice-summary-tools";
import { verifyMcpToken } from "./verify-token";

export function createAdminMcpHandler() {
  const baseHandler = createMcpHandler(
    (server) => {
      registerAiPromptsTools(server);
      registerBillsTools(server);
      registerInterviewConfigTools(server);
      registerInterviewMetricsTools(server);
      registerInterviewReportsTools(server);
      registerPreviewTools(server);
      registerPublicChatSettingsTools(server);
      registerTagsTools(server);
      registerTopicAnalysisTools(server);
      registerUserTopicAnalysisTools(server);
      registerVoiceSummaryTools(server);
    },
    {
      serverInfo: {
        name: "mirai-gikai-admin-mcp",
        version: "0.1.0",
      },
    },
    {
      basePath: "/api",
      verboseLogs: process.env.NODE_ENV !== "production",
    }
  );

  // 401 の WWW-Authenticate に保護リソースのメタデータの URL を載せ、
  // MCP クライアントが OAuth の認可サーバー（Supabase Auth）を見つけられるようにする
  return withMcpAuth(baseHandler, verifyMcpToken, {
    required: true,
    resourceMetadataPath: MCP_RESOURCE_METADATA_PATH,
  });
}
