import "server-only";

import {
  createMcpHandler,
  experimental_withMcpAuth as withMcpAuth,
} from "mcp-handler";
import { registerAiPromptsTools } from "./tools/register-ai-prompts-tools";
import { registerBillsTools } from "./tools/register-bills-tools";
import { registerInterviewMetricsTools } from "./tools/register-interview-metrics-tools";
import { registerPreviewTools } from "./tools/register-preview-tools";
import { registerPublicChatSettingsTools } from "./tools/register-public-chat-settings-tools";
import { registerTagsTools } from "./tools/register-tags-tools";
import { registerTopicAnalysisTools } from "./tools/register-topic-analysis-tools";
import { verifyMcpToken } from "./verify-token";

export function createAdminMcpHandler() {
  const baseHandler = createMcpHandler(
    (server) => {
      registerAiPromptsTools(server);
      registerBillsTools(server);
      registerInterviewMetricsTools(server);
      registerPreviewTools(server);
      registerPublicChatSettingsTools(server);
      registerTagsTools(server);
      registerTopicAnalysisTools(server);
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

  return withMcpAuth(baseHandler, verifyMcpToken, {
    required: true,
  });
}
