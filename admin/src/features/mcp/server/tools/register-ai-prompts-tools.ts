import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { loadPromptEditorData } from "@/features/ai-prompts/server/loaders/load-prompt-editor";
import { previewPromptContent } from "@/features/ai-prompts/server/services/preview-prompt";
import {
  publishPromptDraft,
  savePromptDraft,
} from "@/features/ai-prompts/server/services/save-prompt";
import { getActorId } from "../../shared/utils/get-actor-id";
import { jsonResult } from "../utils/json-result";
import { untrustedJsonResult } from "../utils/untrusted-json-result";

const ACTOR_REQUIRED_ERROR =
  "ADMIN_MCP_ACTOR_ID が未設定のため、プロンプトを保存・公開できません。操作者の管理者ユーザー ID を ADMIN_MCP_ACTOR_ID に設定してください。";

const promptKeySchema = z
  .string()
  .describe(
    "プロンプトのキー。list_ai_prompts で確認できる（例: top-chat-system, interview-chat-system）"
  );
const changeNoteSchema = z
  .string()
  .describe("変更理由（必須、1000文字まで）。履歴と監査ログに残る");
const expectedRevisionSchema = z
  .number()
  .int()
  .nonnegative()
  .describe(
    "get_ai_prompt で取得した revision。他の管理者が更新していると競合エラーになる"
  );

async function loadAllPrompts() {
  const groups = await Promise.all([
    loadPromptEditorData("public-chat"),
    loadPromptEditorData("interview"),
  ]);
  return groups.flatMap((group) =>
    group.prompts.map((prompt) => ({ ...prompt, group: group.group }))
  );
}

export function registerAiPromptsTools(server: McpServer): void {
  server.registerTool(
    "list_ai_prompts",
    {
      title: "AIプロンプト一覧を取得",
      description:
        "公開チャットとAIインタビューのプロンプトの一覧を返す。キー、名前、グループ、必須変数、revision、公開中の版（番号とID）を含む。本文は返さない（get_ai_prompt で取得する）。",
      inputSchema: {},
    },
    async () => {
      const prompts = await loadAllPrompts();
      return jsonResult(
        prompts.map((prompt) => {
          const published = prompt.versions.find(
            (version) => version.id === prompt.publishedVersionId
          );
          return {
            key: prompt.key,
            name: prompt.name,
            group: prompt.group,
            requiredVariables: prompt.requiredVariables,
            revision: prompt.revision,
            publishedVersionId: prompt.publishedVersionId,
            publishedVersion: published?.version ?? null,
          };
        })
      );
    }
  );

  server.registerTool(
    "get_ai_prompt",
    {
      title: "AIプロンプトを取得",
      description:
        "指定キーのプロンプトの状態を返す。必須変数、既定の本文、revision、公開中の版ID、全ての版の履歴（本文・変更理由・作成者）を含む。保存・公開には、ここで得た revision を expectedRevision に渡す。",
      inputSchema: { key: promptKeySchema },
    },
    async ({ key }) => {
      const prompt = (await loadAllPrompts()).find((item) => item.key === key);
      if (!prompt) {
        return jsonResult({
          ok: false,
          error: "対象のプロンプトが見つかりません",
        });
      }
      return untrustedJsonResult({ ok: true, prompt });
    }
  );

  server.registerTool(
    "save_ai_prompt",
    {
      title: "AIプロンプトの下書きを保存",
      description:
        "プロンプトの新しい版を下書きとして保存する。公開版は変わらない（公開は publish_ai_prompt）。本文は必須変数を全て含む必要がある。ADMIN_MCP_ACTOR_ID が未設定だと保存できない。expectedRevision が古いと競合エラー（conflict: true）を返す。",
      inputSchema: {
        key: promptKeySchema,
        content: z.string().describe("プロンプトの本文"),
        changeNote: changeNoteSchema,
        expectedRevision: expectedRevisionSchema,
      },
    },
    async (args, extra) => {
      const actorId = getActorId(extra);
      if (!actorId) {
        return jsonResult({ ok: false, error: ACTOR_REQUIRED_ERROR });
      }
      const result = await savePromptDraft(args, actorId);
      return result.success
        ? untrustedJsonResult({ ok: true, ...result })
        : jsonResult({ ok: false, ...result });
    }
  );

  server.registerTool(
    "publish_ai_prompt",
    {
      title: "AIプロンプトの版を公開",
      description:
        "指定した版を公開版にする。公開中のチャット・インタビューの振る舞いがすぐ変わる。公開前に preview_ai_prompt で内容を確認すること。ADMIN_MCP_ACTOR_ID が未設定だと公開できない。expectedRevision が古いと競合エラー（conflict: true）を返す。",
      inputSchema: {
        key: promptKeySchema,
        versionId: z
          .string()
          .describe("公開する版のID（get_ai_prompt の versions[].id）"),
        changeNote: changeNoteSchema,
        expectedRevision: expectedRevisionSchema,
      },
    },
    async (args, extra) => {
      const actorId = getActorId(extra);
      if (!actorId) {
        return jsonResult({ ok: false, error: ACTOR_REQUIRED_ERROR });
      }
      const result = await publishPromptDraft(args, actorId);
      return jsonResult(
        result.success ? { ok: true, ...result } : { ok: false, ...result }
      );
    }
  );

  server.registerTool(
    "preview_ai_prompt",
    {
      title: "AIプロンプトをプレビュー",
      description:
        "プロンプトの本文を、本番と同じ材料で埋めて見せる。LLM は呼ばず、何も保存しない。公開チャット系は billId（トップページ用は不要）、インタビュー系は interviewConfigId（人物像・言葉づかいは不要）を指定する。",
      inputSchema: {
        key: promptKeySchema,
        content: z.string().describe("確認したいプロンプトの本文"),
        billId: z
          .string()
          .optional()
          .describe("プレビューに使う公開済み施策のID"),
        interviewConfigId: z
          .string()
          .optional()
          .describe("プレビューに使う意見募集のID"),
        askedQuestionCount: z
          .number()
          .int()
          .optional()
          .describe(
            "interview-chat-system 用。聞き終えた話題の数（1以上、既定1）"
          ),
        conversation: z
          .string()
          .optional()
          .describe("要約方針用の会話の例（20000文字まで）"),
      },
    },
    async (args) => {
      const result = await previewPromptContent(args);
      return result.success
        ? untrustedJsonResult({ ok: true, content: result.content })
        : jsonResult({ ok: false, error: result.error });
    }
  );
}
