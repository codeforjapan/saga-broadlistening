import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registerInterviewConfigTools } from "../../admin/src/features/mcp/server/tools/register-interview-config-tools";
import { unwrapUntrustedData } from "../../admin/src/features/mcp/shared/utils/untrusted-data-block";
import {
  adminClient,
  cleanupTestInterviewConfig,
  cleanupTestPolicy,
  createTestInterviewConfig,
  createTestInterviewQuestions,
  createTestOpinion,
  createTestPolicy,
  createTestSession,
  linkPolicyToInterviewConfig,
  uniqueSuffix,
} from "../supabase/utils";
import { createTestRegistry, type TestMcpRegistry } from "./utils";

type Config = {
  id: string;
  name: string;
  slug: string;
  status: string;
  description: string | null;
  rating_enabled: boolean;
  session_count?: number;
};

describe("MCP interview-config tools", () => {
  let registry: TestMcpRegistry;
  const policyIds: string[] = [];
  const configIds: string[] = [];

  beforeEach(() => {
    registry = createTestRegistry();
    registerInterviewConfigTools(registry.asMcpServer());
  });

  afterEach(async () => {
    for (const id of configIds.splice(0)) await cleanupTestInterviewConfig(id);
    for (const id of policyIds.splice(0)) await cleanupTestPolicy(id);
  });

  async function createPolicy() {
    const policy = await createTestPolicy();
    policyIds.push(policy.id);
    return policy;
  }

  async function createLinkedConfig(
    policyId: string,
    overrides: Parameters<typeof createTestInterviewConfig>[0] = {}
  ) {
    const config = await createTestInterviewConfig({
      status: "draft",
      chat_model: "",
      ...overrides,
    });
    configIds.push(config.id);
    await linkPolicyToInterviewConfig(policyId, config.id);
    return config;
  }

  async function readConfig(configId: string) {
    const { data, error } = await adminClient
      .from("interview_configs")
      .select("*")
      .eq("id", configId)
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  function createInput(overrides: Record<string, unknown> = {}) {
    const suffix = uniqueSuffix();
    return {
      name: `MCPテスト意見募集 ${suffix}`,
      slug: `mcp-test-${suffix}`,
      status: "draft",
      chat_model: "",
      participation_mode: "public",
      allowed_provider_keys: [],
      rating_enabled: false,
      chat_log_public: false,
      ...overrides,
    };
  }

  describe("list_interview_configs / get_interview_config", () => {
    it("billId と status で絞り込み、セッション数を含める", async () => {
      const policy = await createPolicy();
      const draft = await createLinkedConfig(policy.id);
      const closed = await createLinkedConfig(policy.id, { status: "closed" });
      await createTestSession(draft.id, null);
      await createTestSession(draft.id, null);

      const all = await registry.callTool<Config[]>("list_interview_configs", {
        billId: policy.id,
      });
      expect(all.map((c) => c.id).sort()).toEqual([draft.id, closed.id].sort());
      expect(all.find((c) => c.id === draft.id)?.session_count).toBe(2);
      expect(all.find((c) => c.id === closed.id)?.session_count).toBe(0);

      const onlyClosed = await registry.callTool<Config[]>(
        "list_interview_configs",
        { billId: policy.id, status: "closed" }
      );
      expect(onlyClosed.map((c) => c.id)).toEqual([closed.id]);
    });

    it("設定・紐づく施策ID・質問を返す", async () => {
      const policy = await createPolicy();
      const config = await createLinkedConfig(policy.id);
      await createTestInterviewQuestions(config.id, [
        { question: "1問目" },
        { question: "2問目" },
      ]);

      const result = await registry.callTool<{
        ok: boolean;
        config: Config;
        policy_ids: string[];
        questions: Array<{ question: string }>;
      }>("get_interview_config", { configId: config.id });
      expect(result.ok).toBe(true);
      expect(result.config.id).toBe(config.id);
      expect(result.policy_ids).toEqual([policy.id]);
      expect(result.questions.map((q) => q.question)).toEqual([
        "1問目",
        "2問目",
      ]);

      // 質問は AI 生成の案を含みうるので untrusted ブロックで包む
      const raw = await registry.callToolRaw("get_interview_config", {
        configId: config.id,
      });
      expect(unwrapUntrustedData(raw)).not.toBeNull();
    });

    it("存在しない設定は ok: false を返す", async () => {
      const result = await registry.callTool<{ ok: boolean }>(
        "get_interview_config",
        { configId: "00000000-0000-4000-8000-000000000000" }
      );
      expect(result.ok).toBe(false);
    });
  });

  describe("create_interview_config", () => {
    it("下書きで作成し、施策に紐づける", async () => {
      const policy = await createPolicy();
      const result = await registry.callTool<{ ok: boolean; configId: string }>(
        "create_interview_config",
        createInput({ policy_ids: [policy.id] })
      );
      expect(result.ok).toBe(true);
      configIds.push(result.configId);

      const config = await readConfig(result.configId);
      expect(config.status).toBe("draft");
      const { data: links } = await adminClient
        .from("policies_interview_configs")
        .select("policy_id")
        .eq("interview_config_id", result.configId);
      expect(links?.map((l) => l.policy_id)).toEqual([policy.id]);
    });

    it("質問が 0 件のまま open で作成すると拒否される", async () => {
      const input = createInput({ status: "open" });
      const result = await registry.callTool<{ ok: boolean; error: string }>(
        "create_interview_config",
        input
      );
      expect(result.ok).toBe(false);
      const { data } = await adminClient
        .from("interview_configs")
        .select("id")
        .eq("slug", input.slug as string);
      expect(data).toEqual([]);
    });
  });

  describe("update_interview_config", () => {
    it("指定しない項目は変わらない", async () => {
      const policy = await createPolicy();
      const config = await createLinkedConfig(policy.id, {
        description: "元の説明",
        estimated_duration: 15,
      });

      const result = await registry.callTool<{ ok: boolean }>(
        "update_interview_config",
        { configId: config.id, name: "更新後の名前", rating_enabled: true }
      );
      expect(result.ok).toBe(true);

      const after = await readConfig(config.id);
      expect(after.name).toBe("更新後の名前");
      expect(after.rating_enabled).toBe(true);
      expect(after.slug).toBe(config.slug);
      expect(after.description).toBe("元の説明");
      expect(after.estimated_duration).toBe(15);
      expect(after.status).toBe("draft");
      const { data: links } = await adminClient
        .from("policies_interview_configs")
        .select("policy_id")
        .eq("interview_config_id", config.id);
      expect(links?.map((l) => l.policy_id)).toEqual([policy.id]);
    });

    it("質問 0 件で open にすると拒否され、設定は変わらない", async () => {
      const policy = await createPolicy();
      const config = await createLinkedConfig(policy.id);

      const result = await registry.callTool<{ ok: boolean; error: string }>(
        "update_interview_config",
        { configId: config.id, status: "open" }
      );
      expect(result.ok).toBe(false);
      expect((await readConfig(config.id)).status).toBe("draft");
    });

    it("open にすると、同じ施策の他の募集中の設定が closed になる", async () => {
      const policy = await createPolicy();
      const previous = await createLinkedConfig(policy.id, { status: "open" });
      const next = await createLinkedConfig(policy.id);
      await createTestInterviewQuestions(next.id, [{ question: "質問" }]);

      const result = await registry.callTool<{ ok: boolean }>(
        "update_interview_config",
        { configId: next.id, status: "open" }
      );
      expect(result.ok).toBe(true);
      expect((await readConfig(next.id)).status).toBe("open");
      expect((await readConfig(previous.id)).status).toBe("closed");
    });

    it("存在しない設定は ok: false を返す", async () => {
      const result = await registry.callTool<{ ok: boolean }>(
        "update_interview_config",
        {
          configId: "00000000-0000-4000-8000-000000000000",
          name: "x",
        }
      );
      expect(result.ok).toBe(false);
    });
  });

  describe("revert_interview_config_to_draft", () => {
    it("open の設定を draft に戻す", async () => {
      const policy = await createPolicy();
      const config = await createLinkedConfig(policy.id, { status: "open" });

      const result = await registry.callTool<{ ok: boolean }>(
        "revert_interview_config_to_draft",
        { configId: config.id }
      );
      expect(result.ok).toBe(true);
      expect((await readConfig(config.id)).status).toBe("draft");
    });
  });

  describe("save_interview_questions", () => {
    it("質問を全件置き換え、順序を採番する", async () => {
      const policy = await createPolicy();
      const config = await createLinkedConfig(policy.id);
      await createTestInterviewQuestions(config.id, [{ question: "古い質問" }]);

      const result = await registry.callTool<{ ok: boolean; count: number }>(
        "save_interview_questions",
        {
          configId: config.id,
          questions: [
            {
              question: "新1",
              follow_up_guide: "観点",
              quick_replies: ["はい"],
            },
            { question: "新2" },
          ],
        }
      );
      expect(result).toEqual({ ok: true, count: 2 });

      const { data } = await adminClient
        .from("interview_questions")
        .select("question, question_order, follow_up_guide, quick_replies")
        .eq("interview_config_id", config.id)
        .order("question_order");
      expect(data?.map((q) => q.question)).toEqual(["新1", "新2"]);
      expect(data?.[0].follow_up_guide).toBe("観点");
      expect(data?.[0].quick_replies).toEqual(["はい"]);
    });
  });

  it("save_interview_questions は募集中の設定の質問を 0 件にしない", async () => {
    const policy = await createPolicy();
    const config = await createLinkedConfig(policy.id, { status: "open" });
    await createTestInterviewQuestions(config.id, [{ question: "残る質問" }]);

    const result = await registry.callTool<{ ok: boolean; error?: string }>(
      "save_interview_questions",
      { configId: config.id, questions: [] }
    );
    expect(result.ok).toBe(false);

    const { data } = await adminClient
      .from("interview_questions")
      .select("question")
      .eq("interview_config_id", config.id);
    expect(data?.map((q) => q.question)).toEqual(["残る質問"]);
  });

  describe("duplicate_interview_config", () => {
    it("質問もコピーし、closed で複製する", async () => {
      const policy = await createPolicy();
      const config = await createLinkedConfig(policy.id, { status: "open" });
      await createTestInterviewQuestions(config.id, [
        { question: "Q1", follow_up_guide: "G1" },
        { question: "Q2" },
      ]);

      const result = await registry.callTool<{ ok: boolean; configId: string }>(
        "duplicate_interview_config",
        { configId: config.id }
      );
      expect(result.ok).toBe(true);
      configIds.push(result.configId);

      const copy = await readConfig(result.configId);
      expect(copy.status).toBe("closed");
      expect(copy.name).toBe(`${config.name}（コピー）`);
      expect(copy.slug).not.toBe(config.slug);
      const { data: questions } = await adminClient
        .from("interview_questions")
        .select("question, follow_up_guide")
        .eq("interview_config_id", result.configId)
        .order("question_order");
      expect(questions).toEqual([
        { question: "Q1", follow_up_guide: "G1" },
        { question: "Q2", follow_up_guide: null },
      ]);
      const { data: links } = await adminClient
        .from("policies_interview_configs")
        .select("policy_id")
        .eq("interview_config_id", result.configId);
      expect(links?.map((l) => l.policy_id)).toEqual([policy.id]);
    });

    it("施策が紐づいていない設定は複製できない", async () => {
      const config = await createTestInterviewConfig({ chat_model: "" });
      configIds.push(config.id);

      const result = await registry.callTool<{ ok: boolean; error: string }>(
        "duplicate_interview_config",
        { configId: config.id }
      );
      expect(result.ok).toBe(false);
    });
  });

  describe("delete_interview_config", () => {
    it("確認なしではエラーになる", async () => {
      const policy = await createPolicy();
      const config = await createLinkedConfig(policy.id, { status: "open" });
      await expect(
        registry.callTool("delete_interview_config", { configId: config.id })
      ).rejects.toThrow();
      expect((await readConfig(config.id)).status).toBe("open");
    });

    it("回答を hidden にして、設定を closed にする", async () => {
      const policy = await createPolicy();
      const config = await createLinkedConfig(policy.id, { status: "open" });
      const session = await createTestSession(config.id, null);
      const opinion = await createTestOpinion(session.id, {
        review_status: "published",
        is_public_by_admin: true,
      });

      const result = await registry.callTool<{ ok: boolean }>(
        "delete_interview_config",
        { configId: config.id, confirm: true }
      );
      expect(result.ok).toBe(true);

      expect((await readConfig(config.id)).status).toBe("closed");
      const { data } = await adminClient
        .from("opinions")
        .select("review_status")
        .eq("id", opinion.id)
        .single();
      expect(data?.review_status).toBe("hidden");
    });
  });
});
