import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { registerUserTopicAnalysisTools } from "../../admin/src/features/mcp/server/tools/register-user-topic-analysis-tools";
import {
  adminClient,
  cleanupTestInterviewConfig,
  cleanupTestUser,
  createTestInterviewConfig,
  createTestOpinionWithSegments,
  createTestUser,
  type TestUser,
} from "../supabase/utils";
import { createTestRegistry, type TestMcpRegistry } from "./utils";

type VersionStatus = "pending" | "running" | "completed" | "failed";

async function insertVersion(
  configId: string,
  version: number,
  status: VersionStatus,
  extra: { is_published?: boolean } = {}
): Promise<string> {
  const { data, error } = await adminClient
    .from("topic_analysis_version")
    .insert({
      interview_config_id: configId,
      version,
      status,
      trigger: "manual",
      ...extra,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`version 作成失敗: ${error?.message}`);
  return data.id;
}

async function insertTopic(
  versionId: string,
  title: string,
  parentTopicId: string | null = null
): Promise<string> {
  const { data, error } = await adminClient
    .from("topic")
    .insert({
      version_id: versionId,
      title,
      description: `${title}の説明`,
      parent_topic_id: parentTopicId,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`topic 作成失敗: ${error?.message}`);
  return data.id;
}

async function assignSegment(
  versionId: string,
  topicId: string,
  segmentId: string
) {
  const { error } = await adminClient.from("topic_opinion").insert({
    version_id: versionId,
    topic_id: topicId,
    opinion_segment_id: segmentId,
  });
  if (error) throw new Error(`topic_opinion 作成失敗: ${error.message}`);
}

describe("MCP user-topic-analysis tools", () => {
  let registry: TestMcpRegistry;
  let user: TestUser;
  const calls: string[][] = [];
  // revalidatePath はリクエスト外（テスト）では throw するため、表示の更新は差し替えて呼び出しだけ記録する
  const revalidatedConfigIds: string[] = [];
  let failNext = false;
  const configIds: string[] = [];

  beforeAll(async () => {
    registry = createTestRegistry();
    registerUserTopicAnalysisTools(registry.asMcpServer(), {
      executeJob: async (args) => {
        calls.push(args);
        if (failNext) {
          failNext = false;
          throw new Error("batch down");
        }
        return { jobId: "fake-job" };
      },
      revalidate: async (interviewConfigId) => {
        revalidatedConfigIds.push(interviewConfigId);
      },
    });
    user = await createTestUser();
  });

  afterAll(async () => {
    await Promise.all(configIds.map((id) => cleanupTestInterviewConfig(id)));
    await cleanupTestUser(user.id);
  });

  async function newConfig() {
    const config = await createTestInterviewConfig();
    configIds.push(config.id);
    return config.id;
  }

  describe("dispatch_user_topic_analysis", () => {
    it("version を作り、Batch に正しい引数を渡す", async () => {
      const configId = await newConfig();
      calls.length = 0;
      const res = await registry.callTool<{ ok: boolean; versionId: string }>(
        "dispatch_user_topic_analysis",
        { configId, strategy: "incremental" }
      );
      expect(res.ok).toBe(true);
      expect(calls).toEqual([
        [
          "--mode=analyze",
          `--interview-config-id=${configId}`,
          `--version-id=${res.versionId}`,
          "--strategy=incremental",
        ],
      ]);
      const { data } = await adminClient
        .from("topic_analysis_version")
        .select("status, trigger")
        .eq("id", res.versionId)
        .single();
      expect(data).toEqual({ status: "pending", trigger: "manual" });
    });

    it("実行中の version があるとスキップする", async () => {
      const configId = await newConfig();
      const running = await insertVersion(configId, 1, "running");
      // 失効判定に掛からない直近の開始時刻にする
      await adminClient
        .from("topic_analysis_version")
        .update({ started_at: new Date().toISOString() })
        .eq("id", running);
      calls.length = 0;
      const res = await registry.callTool<{
        skipped: boolean;
        versionId: string;
      }>("dispatch_user_topic_analysis", { configId });
      expect(res.skipped).toBe(true);
      expect(res.versionId).toBe(running);
      expect(calls).toHaveLength(0);
    });

    it("Batch 投入に失敗すると version を failed にする", async () => {
      const configId = await newConfig();
      failNext = true;
      const res = await registry.callTool<{
        ok: boolean;
        error: string;
        versionId: string;
      }>("dispatch_user_topic_analysis", { configId });
      expect(res.ok).toBe(false);
      expect(res.error).toBe("batch down");
      const { data } = await adminClient
        .from("topic_analysis_version")
        .select("status, error_message")
        .eq("id", res.versionId)
        .single();
      expect(data).toEqual({ status: "failed", error_message: "batch down" });
    });
  });

  it("dispatch_all_user_topic_analysis は analyze-all を投入する（既定 incremental）", async () => {
    calls.length = 0;
    const res = await registry.callTool<{ started: boolean }>(
      "dispatch_all_user_topic_analysis"
    );
    expect(res.started).toBe(true);
    expect(calls).toEqual([["--mode=analyze-all", "--strategy=incremental"]]);
  });

  describe("状態と一覧", () => {
    it("存在しない version は見つからない扱いになる", async () => {
      const missing = "00000000-0000-4000-8000-000000000000";
      const status = await registry.callTool<{ ok: boolean }>(
        "get_user_topic_analysis_status",
        { versionId: missing }
      );
      expect(status.ok).toBe(false);
      const result = await registry.callTool<{ ok: boolean }>(
        "get_user_topic_analysis",
        { versionId: missing }
      );
      expect(result.ok).toBe(false);
    });

    it("一覧と状態を返す", async () => {
      const configId = await newConfig();
      const versionId = await insertVersion(configId, 1, "completed");
      const list = await registry.callTool<Array<{ id: string }>>(
        "list_user_topic_analysis_versions",
        { configId }
      );
      expect(list.map((v) => v.id)).toEqual([versionId]);
      const status = await registry.callTool<{
        ok: boolean;
        status: { status: string };
      }>("get_user_topic_analysis_status", { versionId });
      expect(status.status.status).toBe("completed");
    });
  });

  describe("get_user_topic_analysis", () => {
    it("葉トピックを意見数の降順で、untrusted ブロックに包んで返す", async () => {
      const configId = await newConfig();
      const versionId = await insertVersion(configId, 1, "completed");
      const small = await insertTopic(versionId, "少数トピック");
      const big = await insertTopic(versionId, "多数トピック");
      const parent = await insertTopic(versionId, "大トピック");
      const { segmentIds } = await createTestOpinionWithSegments({
        interviewConfigId: configId,
        userId: user.id,
        segments: [{ title: "a" }, { title: "b" }, { title: "c" }],
      });
      await assignSegment(versionId, small, segmentIds[0]);
      await assignSegment(versionId, big, segmentIds[1]);
      await assignSegment(versionId, big, segmentIds[2]);

      const raw = await registry.callToolRaw("get_user_topic_analysis", {
        versionId,
      });
      expect(raw).toContain("untrusted-user-data");
      const res = await registry.callTool<{
        topics: Array<{ id: string }>;
      }>("get_user_topic_analysis", { versionId });
      // 意見を持たない大トピックは出ない
      expect(res.topics.map((t) => t.id)).toEqual([big, small]);
      expect(res.topics.map((t) => t.id)).not.toContain(parent);
    });
  });

  describe("set_user_topic_analysis_version_published", () => {
    it("公開すると同じ設定の他の version が非公開になる", async () => {
      const configId = await newConfig();
      const v1 = await insertVersion(configId, 1, "completed", {
        is_published: true,
      });
      const v2 = await insertVersion(configId, 2, "completed");
      const res = await registry.callTool<{ ok: boolean }>(
        "set_user_topic_analysis_version_published",
        { versionId: v2, published: true }
      );
      expect(res.ok).toBe(true);
      const { data } = await adminClient
        .from("topic_analysis_version")
        .select("id, is_published")
        .in("id", [v1, v2]);
      const published = Object.fromEntries(
        (data ?? []).map((r) => [r.id, r.is_published])
      );
      expect(published).toEqual({ [v1]: false, [v2]: true });
      expect(revalidatedConfigIds).toContain(configId);

      await registry.callTool("set_user_topic_analysis_version_published", {
        versionId: v2,
        published: false,
      });
      const { data: after } = await adminClient
        .from("topic_analysis_version")
        .select("is_published")
        .eq("id", v2)
        .single();
      expect(after?.is_published).toBe(false);
    });

    it("完了していない version は拒否する", async () => {
      const configId = await newConfig();
      const failed = await insertVersion(configId, 1, "failed");
      const res = await registry.callTool<{ ok: boolean }>(
        "set_user_topic_analysis_version_published",
        { versionId: failed, published: true }
      );
      expect(res.ok).toBe(false);
      const { data } = await adminClient
        .from("topic_analysis_version")
        .select("is_published")
        .eq("id", failed)
        .single();
      expect(data?.is_published).toBe(false);
    });

    it("存在しない version は見つからない扱いになる", async () => {
      const res = await registry.callTool<{ ok: boolean }>(
        "set_user_topic_analysis_version_published",
        {
          versionId: "00000000-0000-4000-8000-000000000000",
          published: true,
        }
      );
      expect(res.ok).toBe(false);
    });
  });

  describe("delete_user_topic", () => {
    it("confirm なしは入力エラーになる", async () => {
      await expect(
        registry.callTool("delete_user_topic", {
          topicId: "00000000-0000-4000-8000-000000000000",
          versionId: "00000000-0000-4000-8000-000000000000",
        })
      ).rejects.toThrow();
    });

    it("葉トピックは削除でき、子を持つトピックは拒否される", async () => {
      const configId = await newConfig();
      const versionId = await insertVersion(configId, 1, "completed");
      const parent = await insertTopic(versionId, "大トピック");
      const child = await insertTopic(versionId, "中トピック", parent);

      const rejected = await registry.callTool<{ ok: boolean }>(
        "delete_user_topic",
        { topicId: parent, versionId, confirm: true }
      );
      expect(rejected.ok).toBe(false);
      const { count } = await adminClient
        .from("topic")
        .select("id", { count: "exact", head: true })
        .eq("version_id", versionId);
      expect(count).toBe(2);

      const ok = await registry.callTool<{ ok: boolean }>("delete_user_topic", {
        topicId: child,
        versionId,
        confirm: true,
      });
      expect(ok.ok).toBe(true);
      const { data } = await adminClient
        .from("topic")
        .select("id")
        .eq("version_id", versionId);
      expect(data?.map((t) => t.id)).toEqual([parent]);
    });
  });
});
