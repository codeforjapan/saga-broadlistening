import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  countSessionsByConfigIds,
  findAllInterviewConfigs,
  findInterviewConfigById,
  findInterviewConfigsByPolicyId,
  findInterviewQuestionsByConfigId,
  findPolicyIdsByInterviewConfigId,
} from "@/features/interview-config/server/repositories/interview-config-repository";
import {
  closeInterviewConfigWithReports,
  revertInterviewConfigToDraftRecord,
} from "@/features/interview-config/server/services/close-interview-config";
import { duplicateInterviewConfigWithQuestions } from "@/features/interview-config/server/services/duplicate-interview-config";
import { patchInterviewConfig } from "@/features/interview-config/server/services/patch-interview-config";
import { replaceInterviewQuestions } from "@/features/interview-config/server/services/replace-interview-questions";
import { createInterviewConfigWithValidation } from "@/features/interview-config/server/services/save-interview-config";
import {
  interviewConfigSchema,
  interviewQuestionSchema,
} from "@/features/interview-config/shared/types";
import { findPublishBlockReason } from "@/features/interview-config/shared/utils/publish-requirement";
import { confirmSchema } from "../../shared/utils/confirm-schema";
import { jsonResult } from "../utils/json-result";
import { untrustedJsonResult } from "../utils/untrusted-json-result";

const NOT_FOUND = "インタビュー設定が見つかりません";

/** interviewConfigSchema の各項目を、すべて省略可にした入力の形 */
const interviewConfigPatchShape = z
  .object(interviewConfigSchema.shape)
  .partial().shape;

export function registerInterviewConfigTools(server: McpServer): void {
  server.registerTool(
    "list_interview_configs",
    {
      title: "意見募集の一覧を取得",
      description:
        "意見募集（インタビュー設定）の一覧を、新しい順に返す。各設定のセッション数（session_count）を含む。billId を指定するとその施策に紐づく設定だけ、status を指定するとその状態だけに絞る。",
      inputSchema: {
        billId: z
          .string()
          .uuid()
          .optional()
          .describe("施策ID。指定するとその施策に紐づく意見募集だけを返す"),
        status: z
          .enum(["draft", "open", "closed"])
          .optional()
          .describe("状態で絞り込む"),
      },
    },
    async ({ billId, status }) => {
      const configs = billId
        ? await findInterviewConfigsByPolicyId(billId)
        : await findAllInterviewConfigs();
      const filtered = status
        ? configs.filter((config) => config.status === status)
        : configs;
      const counts = await countSessionsByConfigIds(filtered.map((c) => c.id));
      return jsonResult(
        filtered.map((config) => ({
          ...config,
          session_count: counts[config.id] ?? 0,
        }))
      );
    }
  );

  server.registerTool(
    "get_interview_config",
    {
      title: "意見募集の詳細を取得",
      description:
        "意見募集の設定、紐づく施策ID（policy_ids）、質問一覧（questions）を返す。",
      inputSchema: {
        configId: z.string().uuid(),
      },
    },
    async ({ configId }) => {
      const config = await findInterviewConfigById(configId);
      if (!config) {
        return jsonResult({ ok: false, error: NOT_FOUND });
      }
      const [policyIds, questions] = await Promise.all([
        findPolicyIdsByInterviewConfigId(configId),
        findInterviewQuestionsByConfigId(configId),
      ]);
      // 質問は AI が生成した案をそのまま保存していることがあるため、データとして渡す
      return untrustedJsonResult({
        ok: true,
        config,
        policy_ids: policyIds,
        questions,
      });
    }
  );

  server.registerTool(
    "create_interview_config",
    {
      title: "意見募集を作成",
      description:
        "意見募集を作成する。policy_ids を指定するとその施策に紐づけ、省略すると施策に紐づかない意見募集になる。質問は save_interview_questions で別に保存するため、質問が 0 件の状態では status を open にして作成できない（draft で作成し、質問を保存してから update_interview_config で open にする）。open にすると、同じ施策の他の募集中の設定は closed になる。chat_model は空にすると既定のモデルを使う。",
      inputSchema: interviewConfigSchema.shape,
    },
    async (input) => {
      const result = await createInterviewConfigWithValidation(input);
      if (!result.success) {
        return jsonResult({ ok: false, error: result.error });
      }
      return jsonResult({ ok: true, configId: result.data.id });
    }
  );

  server.registerTool(
    "update_interview_config",
    {
      title: "意見募集を部分更新",
      description:
        "意見募集を部分更新する。指定した項目だけを変え、省略した項目は今の値のまま残る。null を指定した項目は空になる。policy_ids を指定すると紐づく施策をその集合に差し替え、省略すると紐づけは変えない。status を open にするには質問が 1 件以上必要で、open にすると同じ施策の他の募集中の設定は closed になる。",
      inputSchema: {
        configId: z.string().uuid(),
        ...interviewConfigPatchShape,
      },
    },
    async ({ configId, ...patch }) => {
      const result = await patchInterviewConfig(configId, patch);
      if (!result.success) {
        return jsonResult({ ok: false, error: result.error });
      }
      return jsonResult({ ok: true });
    }
  );

  server.registerTool(
    "revert_interview_config_to_draft",
    {
      title: "意見募集を下書きに戻す",
      description:
        "意見募集の status を draft に戻す。募集中の意見募集を止めて、編集中の状態に戻したいときに使う。",
      inputSchema: {
        configId: z.string().uuid(),
      },
    },
    async ({ configId }) => {
      const config = await findInterviewConfigById(configId);
      if (!config) {
        return jsonResult({ ok: false, error: NOT_FOUND });
      }
      await revertInterviewConfigToDraftRecord(configId);
      return jsonResult({ ok: true });
    }
  );

  server.registerTool(
    "duplicate_interview_config",
    {
      title: "意見募集を複製",
      description:
        "意見募集を質問ごと複製し、新しい設定を closed（終了）で作成する。名前に「（コピー）」が付き、slug には -copy- と乱数が付く。targetBillId を省略すると複製元と同じ施策に紐づける。施策に紐づいていない意見募集は、targetBillId を指定しない限り複製できない。",
      inputSchema: {
        configId: z.string().uuid(),
        targetBillId: z
          .string()
          .uuid()
          .optional()
          .describe("複製先の施策ID。省略時は複製元と同じ施策"),
      },
    },
    async ({ configId, targetBillId }) => {
      const result = await duplicateInterviewConfigWithQuestions(configId, {
        targetBillId,
      });
      if (!result.success) {
        return jsonResult({ ok: false, error: result.error });
      }
      return jsonResult({ ok: true, configId: result.data.id });
    }
  );

  server.registerTool(
    "delete_interview_config",
    {
      title: "意見募集を削除（終了）",
      description:
        "意見募集を「削除」する。物理削除ではなく、配下の回答（意見）をすべて非公開（review_status=hidden）にし、公開中の「みんなの声 まとめ」も非公開（archived）にしてから、設定を closed にして公開から外す。データは残り、管理画面の一覧にも「終了」として残る。元に戻すには、status を戻したうえで、回答を 1 件ずつ公開し直し、まとめも公開し直す必要がある（自動では元に戻らない）。",
      inputSchema: {
        configId: z.string().uuid(),
        confirm: confirmSchema,
      },
    },
    async ({ configId }) => {
      const config = await findInterviewConfigById(configId);
      if (!config) {
        return jsonResult({ ok: false, error: NOT_FOUND });
      }
      await closeInterviewConfigWithReports(configId);
      return jsonResult({ ok: true });
    }
  );

  server.registerTool(
    "save_interview_questions",
    {
      title: "意見募集の質問を保存",
      description:
        "意見募集の質問を、渡した一覧で全件置き換える。既存の質問はすべて消え、配列の順に question_order が採番される。空配列を渡すと質問が 0 件になる。募集中（open）の設定は質問を 0 件にできない。",
      inputSchema: {
        configId: z.string().uuid(),
        questions: z.array(interviewQuestionSchema),
      },
    },
    async ({ configId, questions }) => {
      const config = await findInterviewConfigById(configId);
      if (!config) {
        return jsonResult({ ok: false, error: NOT_FOUND });
      }
      const blockReason = findPublishBlockReason({
        status: config.status,
        questionCount: questions.length,
      });
      if (blockReason) {
        return jsonResult({ ok: false, error: blockReason });
      }
      await replaceInterviewQuestions(configId, questions);
      return jsonResult({ ok: true, count: questions.length });
    }
  );
}
