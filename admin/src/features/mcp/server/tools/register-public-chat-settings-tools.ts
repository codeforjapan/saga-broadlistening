import "server-only";

import { getPublicChatSettings } from "@mirai-gikai/shared/ai/public-chat-settings-repository";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { loadPublicChatSettings } from "@/features/public-chat-settings/server/loaders/load-public-chat-settings";
import { applyPublicChatSettings } from "@/features/public-chat-settings/server/services/apply-public-chat-settings";
import { jsonResult } from "../utils/json-result";

export function registerPublicChatSettingsTools(server: McpServer): void {
  server.registerTool(
    "get_public_chat_settings",
    {
      title: "公開チャット設定を取得",
      description:
        "トップページと施策詳細ページのチャットに共通の設定を返す。chat_model（null は既定モデル）、web_search_enabled、allowed_domains、既定モデル（default_model）を含む。",
      inputSchema: {},
    },
    async () => {
      const { settings, defaultModel } = await loadPublicChatSettings();
      return jsonResult({ ...settings, default_model: defaultModel });
    }
  );

  server.registerTool(
    "update_public_chat_settings",
    {
      title: "公開チャット設定を更新",
      description:
        "公開チャット設定を更新する（PATCH方式）。指定したフィールドのみ更新され、省略したフィールドは現在の値を維持する。公開中のチャットにすぐ反映される。web_search_enabled を true にする場合は allowed_domains に1件以上のドメイン（URLではなくドメイン）が必要で、モデルが Web 検索に対応している必要がある。chat_model に null を渡すと既定モデルに戻る。",
      inputSchema: {
        chat_model: z
          .string()
          .nullable()
          .optional()
          .describe("AIモデルID。null で既定モデル"),
        web_search_enabled: z.boolean().optional(),
        allowed_domains: z
          .array(z.string())
          .optional()
          .describe("Web検索で許可するドメイン（例: city.saga.lg.jp）"),
      },
    },
    async (patch) => {
      const current = await getPublicChatSettings();
      const result = await applyPublicChatSettings({
        chat_model:
          patch.chat_model === undefined
            ? current.chat_model
            : patch.chat_model,
        web_search_enabled:
          patch.web_search_enabled ?? current.web_search_enabled,
        allowed_domains: patch.allowed_domains ?? current.allowed_domains,
      });
      if (!result.success) {
        return jsonResult({ ok: false, error: result.error });
      }
      return jsonResult({ ok: true, settings: await getPublicChatSettings() });
    }
  );
}
