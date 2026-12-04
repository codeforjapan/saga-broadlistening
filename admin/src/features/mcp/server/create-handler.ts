import "server-only";

import {
  createMcpHandler,
  experimental_withMcpAuth as withMcpAuth,
} from "mcp-handler";
import { registerBillsTools } from "./tools/register-bills-tools";
import { registerInterviewMetricsTools } from "./tools/register-interview-metrics-tools";
import { registerPreviewTools } from "./tools/register-preview-tools";
import { registerTagsTools } from "./tools/register-tags-tools";
import { registerTopicAnalysisTools } from "./tools/register-topic-analysis-tools";
import { registerUserTopicAnalysisTools } from "./tools/register-user-topic-analysis-tools";
import { verifyMcpToken } from "./verify-token";

export function createAdminMcpHandler() {
  const baseHandler = createMcpHandler(
    (server) => {
      registerBillsTools(server);
      registerInterviewMetricsTools(server);
      registerPreviewTools(server);
      registerTagsTools(server);
      registerTopicAnalysisTools(server);
      registerUserTopicAnalysisTools(server);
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
