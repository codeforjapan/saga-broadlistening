import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registerInterviewReportsTools } from "../../admin/src/features/mcp/server/tools/register-interview-reports-tools";
import { unwrapUntrustedData } from "../../admin/src/features/mcp/shared/utils/untrusted-data-block";
import {
  adminClient,
  cleanupTestUser,
  createTestAdminUser,
  createTestOpinion,
  createTestOpinionWithSegments,
  createTestPolicyWithConfig,
  createTestSession,
} from "../supabase/utils";
import { createTestRegistry, type TestMcpRegistry } from "./utils";

const fakeRichness = {
  total: 77,
  clarity: 70,
  specificity: 75,
  impact: 80,
  constructiveness: 85,
  reasoning: "テスト",
};

describe("MCP interview reports tools", () => {
  let registry: TestMcpRegistry;
  const cleanups: Array<() => Promise<unknown>> = [];
  const userIds: string[] = [];

  beforeEach(() => {
    registry = createTestRegistry();
    registerInterviewReportsTools(registry.asMcpServer(), {
      moderation: {
        score: async () => ({ score: 12, reasoning: "fake moderation" }),
      },
      contentRichness: { score: async () => fakeRichness },
    });
  });

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) await cleanup();
    for (const id of userIds.splice(0)) await cleanupTestUser(id);
  });

  async function setup() {
    const { config, cleanup } = await createTestPolicyWithConfig();
    cleanups.push(cleanup);
    return config;
  }

  async function fetchOpinion(id: string) {
    const { data, error } = await adminClient
      .from("opinions")
      .select("*")
      .eq("id", id)
      .single();
    if (error) throw error;
    return data;
  }

  describe("list_reports_for_review", () => {
    it("公開判断用の項目を返し、untrusted ブロックで包む", async () => {
      const config = await setup();
      const session = await createTestSession(config.id, null);
      const opinion = await createTestOpinion(session.id, {
        summary: "要約テキスト",
        moderation_score: 20,
        content_richness: { total: 60 },
        is_public_by_user: true,
      });

      const raw = await registry.callToolRaw("list_reports_for_review", {
        configId: config.id,
      });
      expect(unwrapUntrustedData(raw)).not.toBeNull();

      const result = await registry.callTool<{
        reports: Array<Record<string, unknown>>;
        has_more: boolean;
      }>("list_reports_for_review", { configId: config.id });
      expect(result.has_more).toBe(false);
      expect(result.reports).toHaveLength(1);
      expect(result.reports[0]).toMatchObject({
        id: opinion.id,
        summary: "要約テキスト",
        moderation_score: 20,
        total_content_richness: 60,
        is_public_by_user: true,
        is_public_by_admin: false,
        review_status: "pending_review",
      });
    });
  });

  it("list_reports_for_review は limit / offset で続きを取得できる", async () => {
    const config = await setup();
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const o = await createTestOpinion(
        (await createTestSession(config.id, null)).id
      );
      ids.push(o.id);
    }

    type Page = { reports: Array<{ id: string }>; has_more: boolean };
    const first = await registry.callTool<Page>("list_reports_for_review", {
      configId: config.id,
      limit: 2,
    });
    expect(first.reports).toHaveLength(2);
    expect(first.has_more).toBe(true);

    const second = await registry.callTool<Page>("list_reports_for_review", {
      configId: config.id,
      limit: 2,
      offset: 2,
    });
    expect(second.reports).toHaveLength(1);
    expect(second.has_more).toBe(false);

    const seen = [...first.reports, ...second.reports].map((r) => r.id);
    expect(seen.sort()).toEqual([...ids].sort());
  });

  describe("update_report_visibility", () => {
    it("actor を reviewed_by に記録し、未設定なら null になる", async () => {
      const config = await setup();
      const admin = await createTestAdminUser();
      userIds.push(admin.id);
      const a = await createTestOpinion(
        (await createTestSession(config.id, null)).id,
        { is_public_by_user: true }
      );
      const b = await createTestOpinion(
        (await createTestSession(config.id, null)).id,
        { is_public_by_user: true }
      );

      const withActor = await registry.callTool<{ ok: boolean }>(
        "update_report_visibility",
        { reportId: a.id, isPublic: true },
        { actorId: admin.id }
      );
      expect(withActor.ok).toBe(true);
      const rowA = await fetchOpinion(a.id);
      expect(rowA.reviewed_by).toBe(admin.id);
      expect(rowA.is_public_by_admin).toBe(true);
      expect(rowA.review_status).toBe("published");

      await registry.callTool("update_report_visibility", {
        reportId: b.id,
        isPublic: true,
      });
      expect((await fetchOpinion(b.id)).reviewed_by).toBeNull();
    });

    it("本人が非公開にしている回答は公開できない", async () => {
      const config = await setup();
      const opinion = await createTestOpinion(
        (await createTestSession(config.id, null)).id,
        { is_public_by_user: false }
      );

      const result = await registry.callTool<{ ok: boolean; error?: string }>(
        "update_report_visibility",
        { reportId: opinion.id, isPublic: true }
      );
      expect(result.ok).toBe(false);
      expect(result.error).toContain("ユーザーが非公開");
      expect((await fetchOpinion(opinion.id)).is_public_by_admin).toBe(false);
    });
  });

  describe("bulk publish", () => {
    it("件数と一括公開の結果が一致し、actor が記録される", async () => {
      const config = await setup();
      const admin = await createTestAdminUser();
      userIds.push(admin.id);
      const eligible = [] as string[];
      for (let i = 0; i < 2; i++) {
        const o = await createTestOpinion(
          (await createTestSession(config.id, null)).id,
          {
            is_public_by_user: true,
            moderation_score: 10,
            content_richness: { total: 80 },
          }
        );
        eligible.push(o.id);
      }
      // 条件外: スコアが高い / 本人が非公開
      const highScore = await createTestOpinion(
        (await createTestSession(config.id, null)).id,
        {
          is_public_by_user: true,
          moderation_score: 90,
          content_richness: { total: 80 },
        }
      );
      const notConsented = await createTestOpinion(
        (await createTestSession(config.id, null)).id,
        {
          is_public_by_user: false,
          moderation_score: 10,
          content_richness: { total: 80 },
        }
      );

      const filter = {
        configId: config.id,
        maxModerationScore: 30,
        minContentRichness: 50,
      };
      const count = await registry.callTool<{ count: number }>(
        "count_bulk_publish_targets",
        filter
      );
      expect(count.count).toBe(2);

      const mismatch = await registry.callTool<{ ok: boolean; count: number }>(
        "bulk_publish_reports",
        { ...filter, expectedCount: count.count + 1 },
        { actorId: admin.id }
      );
      expect(mismatch).toMatchObject({ ok: false, count: count.count });
      for (const id of eligible) {
        expect((await fetchOpinion(id)).review_status).toBe("pending_review");
      }

      const published = await registry.callTool<{ updatedCount: number }>(
        "bulk_publish_reports",
        { ...filter, expectedCount: count.count },
        { actorId: admin.id }
      );
      expect(published.updatedCount).toBe(count.count);

      for (const id of eligible) {
        const row = await fetchOpinion(id);
        expect(row.review_status).toBe("published");
        expect(row.reviewed_by).toBe(admin.id);
      }
      expect((await fetchOpinion(highScore.id)).review_status).toBe(
        "pending_review"
      );
      expect((await fetchOpinion(notConsented.id)).review_status).toBe(
        "pending_review"
      );

      const after = await registry.callTool<{ count: number }>(
        "count_bulk_publish_targets",
        filter
      );
      expect(after.count).toBe(0);
    });

    it("actor 未設定なら reviewed_by は null", async () => {
      const config = await setup();
      const o = await createTestOpinion(
        (await createTestSession(config.id, null)).id,
        {
          is_public_by_user: true,
          moderation_score: 10,
          content_richness: { total: 80 },
        }
      );
      await registry.callTool("bulk_publish_reports", {
        configId: config.id,
        maxModerationScore: 30,
        minContentRichness: 50,
        expectedCount: 1,
      });
      const row = await fetchOpinion(o.id);
      expect(row.review_status).toBe("published");
      expect(row.reviewed_by).toBeNull();
    });
  });

  describe("採点", () => {
    it("run_moderation_scoring は Fake の結果を保存する（1件・複数件）", async () => {
      const config = await setup();
      const ids: string[] = [];
      for (let i = 0; i < 2; i++) {
        const { opinionId } = await createTestOpinionWithSegments({
          interviewConfigId: config.id,
          userId: null,
          segments: [{}],
        });
        ids.push(opinionId);
      }

      const single = await registry.callTool<{ processed: number }>(
        "run_moderation_scoring",
        { reportIds: [ids[0]] }
      );
      expect(single.processed).toBe(1);
      const row0 = await fetchOpinion(ids[0]);
      expect(row0.moderation_score).toBe(12);
      expect(row0.moderation_reasoning).toBe("fake moderation");

      const batch = await registry.callTool<{
        total: number;
        processed: number;
        failed: number;
      }>("run_moderation_scoring", { reportIds: ids });
      expect(batch).toEqual({ total: 2, processed: 2, failed: 0 });
      expect((await fetchOpinion(ids[1])).moderation_score).toBe(12);
    });

    it("run_content_richness_scoring は Fake の結果を保存する", async () => {
      const config = await setup();
      const { opinionId } = await createTestOpinionWithSegments({
        interviewConfigId: config.id,
        userId: null,
        segments: [{}],
      });

      const result = await registry.callTool<{ total: number }>(
        "run_content_richness_scoring",
        { reportId: opinionId }
      );
      expect(result.total).toBe(77);
      expect((await fetchOpinion(opinionId)).total_content_richness).toBe(77);
    });

    it("list_moderation_target_ids は未採点だけ / 全件を返す", async () => {
      const config = await setup();
      const unscored = await createTestOpinion(
        (await createTestSession(config.id, null)).id
      );
      const scored = await createTestOpinion(
        (await createTestSession(config.id, null)).id,
        { moderation_score: 5 }
      );

      const onlyUnscored = await registry.callTool<{ reportIds: string[] }>(
        "list_moderation_target_ids",
        { mode: "unscored" }
      );
      expect(onlyUnscored.reportIds).toContain(unscored.id);
      expect(onlyUnscored.reportIds).not.toContain(scored.id);

      const all = await registry.callTool<{ reportIds: string[] }>(
        "list_moderation_target_ids",
        { mode: "all" }
      );
      expect(all.reportIds).toEqual(
        expect.arrayContaining([unscored.id, scored.id])
      );
    });

    it("run_moderation_scoring は 101 件を拒否する", async () => {
      const ids = Array.from({ length: 101 }, () => crypto.randomUUID());
      await expect(
        registry.callTool("run_moderation_scoring", { reportIds: ids })
      ).rejects.toThrow();
    });
  });
});
