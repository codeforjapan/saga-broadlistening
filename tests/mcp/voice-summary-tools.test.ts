import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registerVoiceSummaryTools } from "../../admin/src/features/mcp/server/tools/register-voice-summary-tools";
import {
  adminClient,
  cleanupTestInterviewConfig,
  cleanupTestUser,
  createTestAdminUser,
  createTestInterviewConfig,
  createTestOpinionWithSegments,
  createTestPublicOpinions,
} from "../supabase/utils";
import { createTestRegistry, type TestMcpRegistry } from "./utils";

const VALID_MARKDOWN =
  "# 問い\n\n冒頭の段落です。\n\n## 課題\n- **項目**：説明";
const EDITED_MARKDOWN =
  "# 問い\n\n編集後の段落です。\n\n## 課題\n- **項目**：説明";

type Result = { ok: boolean; error?: string; validationErrors?: string[] };

describe("MCP voice summary tools", () => {
  let registry: TestMcpRegistry;
  let configId: string;
  let calls: number;
  const userIds: string[] = [];

  beforeEach(async () => {
    calls = 0;
    registry = createTestRegistry();
    registerVoiceSummaryTools(registry.asMcpServer(), {
      generate: async () => {
        calls += 1;
        return VALID_MARKDOWN;
      },
    });
    configId = (await createTestInterviewConfig({ status: "open" })).id;
  });

  afterEach(async () => {
    await cleanupTestInterviewConfig(configId);
    for (const id of userIds.splice(0)) await cleanupTestUser(id);
  });

  async function insertSummary(
    status: "draft" | "published" | "archived",
    contentMd = VALID_MARKDOWN
  ) {
    const { data, error } = await adminClient
      .from("theme_voice_summaries")
      .insert({
        interview_config_id: configId,
        content_md: contentMd,
        status,
        source_topic_count: 1,
        source_opinion_count: 1,
        source_topic_ids: [],
        ...(status === "published"
          ? { published_at: new Date().toISOString() }
          : {}),
      })
      .select("id")
      .single();
    if (error) throw error;
    return data.id;
  }

  async function findSummary(id: string) {
    const { data, error } = await adminClient
      .from("theme_voice_summaries")
      .select("status, content_md, edited_by")
      .eq("id", id)
      .single();
    if (error) throw error;
    return data;
  }

  async function publishAnalysis() {
    const { segmentIds } = await createTestOpinionWithSegments({
      interviewConfigId: configId,
      userId: null,
      segments: [{ title: "求人が少ない", content: "市内に求人が少ない" }],
      opinion: {
        review_status: "published",
        is_public_by_user: true,
        is_public_by_admin: true,
        moderation_score: 0,
      },
    });
    const { data: version, error } = await adminClient
      .from("topic_analysis_version")
      .insert({
        interview_config_id: configId,
        version: 1,
        status: "completed",
        is_published: true,
        trigger: "manual",
      })
      .select("id")
      .single();
    if (error) throw error;
    const { data: topic, error: topicError } = await adminClient
      .from("topic")
      .insert({
        version_id: version.id,
        title: "仕事の選択肢",
        description: "求人が少ないという意見",
        sort_order: 0,
      })
      .select("id")
      .single();
    if (topicError) throw topicError;
    const { error: linkError } = await adminClient.from("topic_opinion").insert(
      segmentIds.map((segmentId) => ({
        topic_id: topic.id,
        opinion_segment_id: segmentId,
        version_id: version.id,
      }))
    );
    if (linkError) throw linkError;
  }

  describe("get_voice_summary", () => {
    it("版の一覧と生成できない理由を untrusted ブロックで返す", async () => {
      const id = await insertSummary("draft");

      const raw = await registry.callToolRaw("get_voice_summary", { configId });
      expect(raw).toContain("untrusted-user-data");

      const result = await registry.callTool<{
        ok: boolean;
        summaries: Array<{ id: string; content_md: string }>;
        disabledReason: string | null;
      }>("get_voice_summary", { configId });
      expect(result.ok).toBe(true);
      expect(result.summaries.map((s) => s.id)).toEqual([id]);
      expect(result.summaries[0].content_md).toBe(VALID_MARKDOWN);
      expect(result.disabledReason).toContain("20件以上");
    });

    it("存在しないテーマはエラーを返す", async () => {
      const result = await registry.callTool<Result>("get_voice_summary", {
        configId: "00000000-0000-4000-8000-000000000000",
      });
      expect(result.ok).toBe(false);
    });
  });

  describe("generate_voice_summary", () => {
    it("公開意見が足りなければ生成しない", async () => {
      const result = await registry.callTool<Result>("generate_voice_summary", {
        configId,
      });
      expect(result.ok).toBe(false);
      expect(calls).toBe(0);
    });

    it("Fake の generate で下書きが作られ、作った下書きを返す", async () => {
      await createTestPublicOpinions({
        interviewConfigId: configId,
        userId: null,
        count: 20,
      });
      await publishAnalysis();

      const result = await registry.callTool<{
        ok: boolean;
        summary: { id: string; status: string; content_md: string };
      }>("generate_voice_summary", { configId });

      expect(result.ok).toBe(true);
      expect(calls).toBe(1);
      expect(result.summary.status).toBe("draft");
      expect(result.summary.content_md).toBe(VALID_MARKDOWN);
      expect((await findSummary(result.summary.id)).status).toBe("draft");
    });
  });

  describe("save_voice_summary_draft", () => {
    it("下書きを保存し、edited_by に actor を入れる", async () => {
      const actor = await createTestAdminUser();
      userIds.push(actor.id);
      const id = await insertSummary("draft");

      const result = await registry.callTool<Result>(
        "save_voice_summary_draft",
        { id, contentMd: EDITED_MARKDOWN },
        { actorId: actor.id }
      );

      expect(result.ok).toBe(true);
      expect(await findSummary(id)).toMatchObject({
        content_md: EDITED_MARKDOWN,
        edited_by: actor.id,
      });
    });

    it("actor が未設定なら edited_by は null", async () => {
      const id = await insertSummary("draft");

      const result = await registry.callTool<Result>(
        "save_voice_summary_draft",
        { id, contentMd: EDITED_MARKDOWN }
      );

      expect(result.ok).toBe(true);
      expect((await findSummary(id)).edited_by).toBeNull();
    });

    it("Markdown の検証エラーが返り、保存されない", async () => {
      const id = await insertSummary("draft");

      const result = await registry.callTool<Result>(
        "save_voice_summary_draft",
        { id, contentMd: "段落だけで見出しがない" }
      );

      expect(result.ok).toBe(false);
      expect(result.validationErrors?.length).toBeGreaterThan(0);
      expect((await findSummary(id)).content_md).toBe(VALID_MARKDOWN);
    });

    it("下書き以外は保存できない", async () => {
      const id = await insertSummary("archived");

      const result = await registry.callTool<Result>(
        "save_voice_summary_draft",
        { id, contentMd: EDITED_MARKDOWN }
      );

      expect(result.ok).toBe(false);
      expect(result.error).toContain("下書きだけ");
      expect((await findSummary(id)).content_md).toBe(VALID_MARKDOWN);
    });
  });

  describe("publish_voice_summary / unpublish_voice_summary", () => {
    it("公開意見が足りなければ公開できない", async () => {
      const id = await insertSummary("draft");

      const result = await registry.callTool<Result>("publish_voice_summary", {
        id,
      });

      expect(result.ok).toBe(false);
      expect((await findSummary(id)).status).toBe("draft");
    });

    it("公開すると前の公開版がアーカイブされ、非公開にできる", async () => {
      await createTestPublicOpinions({
        interviewConfigId: configId,
        userId: null,
        count: 20,
      });
      const previousId = await insertSummary("published");
      const nextId = await insertSummary("draft");

      const published = await registry.callTool<Result>(
        "publish_voice_summary",
        { id: nextId }
      );

      expect(published.ok).toBe(true);
      expect((await findSummary(previousId)).status).toBe("archived");
      expect((await findSummary(nextId)).status).toBe("published");

      const unpublished = await registry.callTool<Result>(
        "unpublish_voice_summary",
        { id: nextId }
      );
      expect(unpublished.ok).toBe(true);
      expect((await findSummary(nextId)).status).toBe("archived");

      const again = await registry.callTool<Result>("unpublish_voice_summary", {
        id: nextId,
      });
      expect(again.ok).toBe(false);
    });
  });

  describe("duplicate_voice_summary", () => {
    it("下書きとして複製し、edited_by に actor を入れる", async () => {
      const actor = await createTestAdminUser();
      userIds.push(actor.id);
      const id = await insertSummary("archived");

      const result = await registry.callTool<Result & { id: string }>(
        "duplicate_voice_summary",
        { id },
        { actorId: actor.id }
      );

      expect(result.ok).toBe(true);
      expect(result.id).not.toBe(id);
      expect(await findSummary(result.id)).toMatchObject({
        status: "draft",
        content_md: VALID_MARKDOWN,
        edited_by: actor.id,
      });
    });
  });
});
