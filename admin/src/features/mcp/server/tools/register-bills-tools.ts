import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  findBills,
  updateBillPublishStatus,
} from "@/features/bills/server/repositories/bill-repository";
import { deleteBillWithSideEffects } from "@/features/bills/server/services/delete-bill";
import { duplicateBillRecord } from "@/features/bills/server/services/duplicate-bill";
import {
  createBillsTags,
  deleteBillsTags,
  findBillById,
  findBillBySlug,
  findBillContentsByBillId,
  findBillsTagsByBillId,
  upsertBillContent,
} from "@/features/bills-edit/server/repositories/bill-edit-repository";
import { createBillWithSideEffects } from "@/features/bills-edit/server/services/create-bill-with-side-effects";
import { updateBillWithSideEffects } from "@/features/bills-edit/server/services/update-bill-with-side-effects";
import {
  billCreateSchema,
  billUpdateSchema,
} from "@/features/bills-edit/shared/types";
import { billContentsUpdateSchema } from "@/features/bills-edit/shared/types/bill-contents";
import { calculateSetDiff } from "@/lib/utils/calculate-set-diff";
import { confirmSchema } from "../../shared/utils/confirm-schema";
import { invalidateBillsCache } from "../utils/invalidate-bills-cache";
import { jsonResult } from "../utils/json-result";

export function registerBillsTools(server: McpServer): void {
  server.registerTool(
    "list_bills",
    {
      title: "施策一覧を取得",
      description:
        "mirai議会adminに登録されている施策を返す。publish_status でフィルタ可能。",
      inputSchema: {
        publish_status: z
          .enum(["draft", "published"])
          .optional()
          .describe("公開ステータスでフィルタ"),
      },
    },
    async ({ publish_status }) => {
      const bills = await findBills();
      const filtered = publish_status
        ? bills.filter((bill) => bill.publish_status === publish_status)
        : bills;
      return jsonResult(filtered);
    }
  );

  server.registerTool(
    "get_bill",
    {
      title: "施策詳細を取得",
      description:
        "指定IDの施策本体、policy_contents（ふつう/難しい）、紐づくtag_idを返す。",
      inputSchema: {
        billId: z.string().uuid(),
      },
    },
    async ({ billId }) => {
      const [bill, contents, tagIds] = await Promise.all([
        findBillById(billId),
        findBillContentsByBillId(billId),
        findBillsTagsByBillId(billId),
      ]);
      return jsonResult({ bill, contents, tagIds });
    }
  );

  server.registerTool(
    "get_bill_by_slug",
    {
      title: "slugで施策を検索",
      description:
        "指定slugの施策本体、policy_contents（ふつう/難しい）、紐づくtag_idを返す。slugが一致する施策がない場合はエラーになる。",
      inputSchema: {
        slug: z.string().max(200).describe("施策のslug"),
      },
    },
    async ({ slug }) => {
      const bill = await findBillBySlug(slug);
      const [contents, tagIds] = await Promise.all([
        findBillContentsByBillId(bill.id),
        findBillsTagsByBillId(bill.id),
      ]);
      return jsonResult({ bill, contents, tagIds });
    }
  );

  server.registerTool(
    "create_bill",
    {
      title: "施策を作成",
      description:
        "policiesテーブルに新しい施策を作成する。コンテンツやタグは別ツール（update_bill_contents / update_bill_tags）で後から設定する。",
      inputSchema: billCreateSchema.shape,
    },
    async (input) => {
      const inserted = await createBillWithSideEffects(input);
      return jsonResult({ ok: true, bill: inserted });
    }
  );

  server.registerTool(
    "update_bill",
    {
      title: "施策を更新",
      description:
        "指定IDの施策のメタ情報（name, department, contact, enable_ai_chat 等）を部分更新する。指定したフィールドのみが更新され、省略したフィールドは変更されない。",
      inputSchema: {
        billId: z.string().uuid(),
        ...billUpdateSchema.partial().shape,
      },
    },
    async ({ billId, ...rest }) => {
      await updateBillWithSideEffects(billId, rest);
      return jsonResult({ ok: true });
    }
  );

  server.registerTool(
    "update_bill_publish_status",
    {
      title: "施策の公開ステータスを変更",
      description: "施策の publish_status を draft / published に変更する。",
      inputSchema: {
        billId: z.string().uuid(),
        publishStatus: z.enum(["draft", "published"]),
      },
    },
    async ({ billId, publishStatus }) => {
      await updateBillPublishStatus(billId, publishStatus);
      await invalidateBillsCache();
      return jsonResult({ ok: true });
    }
  );

  server.registerTool(
    "update_bill_contents",
    {
      title: "施策のコンテンツを更新",
      description:
        "施策のコンテンツ（title/summary/content）を difficulty=normal / hard ごとにupsertする。空文字のみの難易度はスキップ。親施策（公開中の子施策がある施策）の summary は TOP のカードの説明文と SNS でシェアしたときの説明文に使い、施策ページには表示しない。content は、先頭に書いた見出しと文が施策ページの画像のすぐ下に表示される。",
      inputSchema: {
        billId: z.string().uuid(),
        ...billContentsUpdateSchema.shape,
      },
    },
    async ({ billId, normal, hard }) => {
      const byDifficulty = { normal, hard } as const;
      await Promise.all(
        (["normal", "hard"] as const).map(async (difficulty) => {
          const data = byDifficulty[difficulty];
          if (!data.title && !data.summary && !data.content) return;
          await upsertBillContent({
            billId,
            difficultyLevel: difficulty,
            title: data.title,
            summary: data.summary,
            content: data.content,
          });
        })
      );
      await invalidateBillsCache();
      return jsonResult({ ok: true });
    }
  );

  server.registerTool(
    "update_bill_tags",
    {
      title: "施策のタグを更新",
      description:
        "施策に紐づくタグIDの集合を指定の集合に差し替える（差分のみinsert/delete）。",
      inputSchema: {
        billId: z.string().uuid(),
        tagIds: z.array(z.string().uuid()),
      },
    },
    async ({ billId, tagIds }) => {
      const existingTagIds = await findBillsTagsByBillId(billId);
      const { toAdd, toDelete } = calculateSetDiff(existingTagIds, tagIds);
      if (toDelete.length > 0) {
        await deleteBillsTags(billId, toDelete);
      }
      if (toAdd.length > 0) {
        await createBillsTags(billId, toAdd);
      }
      await invalidateBillsCache();
      return jsonResult({ ok: true, added: toAdd, removed: toDelete });
    }
  );

  server.registerTool(
    "duplicate_bill",
    {
      title: "施策を複製",
      description:
        "指定IDの施策とコンテンツ（ふつう/難しい）を複製し、新しい施策を下書きで作成する。名前に「(複製)」が付き、slug には -copy- と乱数が付く。タグは複製しない。",
      inputSchema: {
        billId: z.string().uuid(),
      },
    },
    async ({ billId }) => {
      const result = await duplicateBillRecord(billId);
      if (!result.success) {
        return jsonResult({ ok: false, error: result.error });
      }
      return jsonResult({ ok: true, billId: result.data.billId });
    }
  );

  server.registerTool(
    "delete_bill",
    {
      title: "施策を削除",
      description:
        "指定IDの施策を削除する。取り消せない。コンテンツ・タグの紐づけ・プレビュートークン・チャット履歴も消える。紐づく意見募集は削除されず、施策なしの状態で残る（公開中なら公開のまま）。子の施策は親なしになる。",
      inputSchema: {
        billId: z.string().uuid(),
        confirm: confirmSchema,
      },
    },
    async ({ billId }) => {
      await deleteBillWithSideEffects(billId);
      return jsonResult({ ok: true });
    }
  );
}
