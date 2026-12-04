import "server-only";

import type { GenerateMarkdownFn } from "@mirai-gikai/topic-analysis-core/voice-summary";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { loadVoiceSummaryOverview } from "@/features/voice-summary/server/loaders/load-voice-summary-overview";
import { findVoiceSummaryById } from "@/features/voice-summary/server/repositories/voice-summary-repository";
import { generateVoiceSummaryDraft } from "@/features/voice-summary/server/services/generate-voice-summary-draft";
import {
  duplicateVoiceSummary,
  publishVoiceSummaryById,
  saveVoiceSummaryDraft,
  unpublishVoiceSummaryById,
} from "@/features/voice-summary/server/services/voice-summary-service";
import { getActorId } from "../../shared/utils/get-actor-id";
import { jsonResult } from "../utils/json-result";
import { untrustedJsonResult } from "../utils/untrusted-json-result";

type VoiceSummaryToolDeps = {
  /** テストで LLM を差し替える */
  generate?: GenerateMarkdownFn;
};

export function registerVoiceSummaryTools(
  server: McpServer,
  deps: VoiceSummaryToolDeps = {}
): void {
  server.registerTool(
    "get_voice_summary",
    {
      title: "声のまとめを取得",
      description:
        "指定テーマ（configId）の声のまとめの版一覧（本文Markdown付き）と、生成できない理由（生成できるなら null）を返す。本文はAIが利用者の意見から作った文章を含む。",
      inputSchema: { configId: z.string().uuid() },
    },
    async ({ configId }) => {
      const overview = await loadVoiceSummaryOverview(configId);
      if (overview === null) {
        return jsonResult({ ok: false, error: "テーマが見つかりません" });
      }
      return untrustedJsonResult({ ok: true, ...overview });
    }
  );

  server.registerTool(
    "generate_voice_summary",
    {
      title: "声のまとめの下書きを生成",
      description:
        "公開中のトピック分析から、声のまとめの下書きをAIで作る（数十秒かかることがある）。公開意見が最低件数に満たない、または公開中の分析がないテーマでは作れない。作った下書きを返す。",
      inputSchema: { configId: z.string().uuid() },
    },
    async ({ configId }) => {
      const result = await generateVoiceSummaryDraft(configId, {
        generate: deps.generate,
      });
      if (!result.success) {
        return jsonResult({ ok: false, error: result.error });
      }
      const summary = await findVoiceSummaryById(result.id);
      return untrustedJsonResult({ ok: true, summary });
    }
  );

  server.registerTool(
    "save_voice_summary_draft",
    {
      title: "声のまとめの下書きを保存",
      description:
        "下書きの本文Markdownを更新する。記法の検証に通らなければ保存しない。下書き以外（公開中・公開終了）は保存できないので、duplicate_voice_summary で複製してから編集する。",
      inputSchema: {
        id: z.string().uuid(),
        contentMd: z.string(),
      },
    },
    async ({ id, contentMd }, extra) => {
      const result = await saveVoiceSummaryDraft({
        id,
        contentMd,
        actorId: getActorId(extra),
      });
      if (!result.success) {
        return jsonResult({
          ok: false,
          error: result.error,
          validationErrors: result.validationErrors,
        });
      }
      return jsonResult({ ok: true });
    }
  );

  server.registerTool(
    "publish_voice_summary",
    {
      title: "声のまとめを公開",
      description:
        "版を公開する。同じテーマで公開中だった版は公開終了になる。公開サイトにすぐ反映される。公開意見が最低件数を割っていると公開できない。",
      inputSchema: { id: z.string().uuid() },
    },
    async ({ id }) => {
      const result = await publishVoiceSummaryById(id);
      if (!result.success) {
        return jsonResult({
          ok: false,
          error: result.error,
          validationErrors: result.validationErrors,
        });
      }
      return jsonResult({ ok: true });
    }
  );

  server.registerTool(
    "unpublish_voice_summary",
    {
      title: "声のまとめを非公開にする",
      description:
        "公開中の版を公開終了にする。公開サイトからすぐ消える。公開中の版にだけ使える。",
      inputSchema: { id: z.string().uuid() },
    },
    async ({ id }) => {
      const result = await unpublishVoiceSummaryById(id);
      if (!result.success) {
        return jsonResult({ ok: false, error: result.error });
      }
      return jsonResult({ ok: true });
    }
  );

  server.registerTool(
    "duplicate_voice_summary",
    {
      title: "声のまとめを複製",
      description:
        "版を複製して新しい下書きを作る（公開中・公開終了の版を直すとき）。新しい版のIDを返す。",
      inputSchema: { id: z.string().uuid() },
    },
    async ({ id }, extra) => {
      const result = await duplicateVoiceSummary(id, getActorId(extra));
      if (!result.success) {
        return jsonResult({ ok: false, error: result.error });
      }
      return jsonResult({ ok: true, id: result.id });
    }
  );
}
