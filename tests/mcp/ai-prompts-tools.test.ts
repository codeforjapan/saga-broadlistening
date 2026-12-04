import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { registerAiPromptsTools } from "../../admin/src/features/mcp/server/tools/register-ai-prompts-tools";
import { adminClient, createTestAdminUser } from "../supabase/utils";
import { createTestRegistry, type TestMcpRegistry } from "./utils";

const KEY = "top-chat-system";

type PromptState = {
  ok: boolean;
  prompt: {
    key: string;
    revision: number;
    publishedVersionId: string | null;
    defaultContent: string;
    versions: Array<{
      id: string;
      version: number;
      content: string;
      createdBy: string | null;
    }>;
  };
};

type MutationResult = {
  ok: boolean;
  error?: string;
  conflict?: boolean;
  revision?: number;
  version?: { id: string; createdBy: string | null };
};

describe("MCP ai prompts tools", () => {
  let registry: TestMcpRegistry;
  let promptId: string;
  let original: { revision: number; published_version_id: string | null };
  // 監査ログと版は追記専用で作成者の行ごと消せないため、ユーザーはファイルで 1 人だけ作る
  let actorId: string;

  async function getState(): Promise<PromptState> {
    return registry.callTool<PromptState>("get_ai_prompt", { key: KEY });
  }

  beforeAll(async () => {
    actorId = (await createTestAdminUser()).id;
  });

  beforeEach(async () => {
    registry = createTestRegistry();
    registerAiPromptsTools(registry.asMcpServer());
    const { data, error } = await adminClient
      .from("ai_prompts")
      .select("id, revision, published_version_id")
      .eq("key", KEY)
      .single();
    if (error) throw error;
    promptId = data.id;
    original = {
      revision: data.revision,
      published_version_id: data.published_version_id,
    };
  });

  afterEach(async () => {
    // プロンプトはキーごとに全体で 1 行。版と監査ログは追記専用で消せないので、
    // 公開版と revision だけ元に戻す（作った版は変更理由 "mcp test" の下書きとして残る）
    await adminClient
      .from("ai_prompts")
      .update({
        published_version_id: original.published_version_id,
        revision: original.revision,
      })
      .eq("id", promptId);
  });

  describe("list_ai_prompts", () => {
    it("キー・必須変数・公開中の版を返し、本文は返さない", async () => {
      const list =
        await registry.callTool<
          Array<Record<string, unknown> & { key: string }>
        >("list_ai_prompts");

      expect(list.map((item) => item.key)).toEqual(
        expect.arrayContaining([KEY, "interview-chat-system"])
      );
      const item = list.find((entry) => entry.key === KEY);
      expect(item).toMatchObject({
        key: KEY,
        group: "public-chat",
        revision: original.revision,
        publishedVersionId: original.published_version_id,
      });
      expect(item).not.toHaveProperty("content");
      expect(item).not.toHaveProperty("versions");
    });
  });

  describe("get_ai_prompt", () => {
    it("履歴を含む状態を返す", async () => {
      const state = await getState();
      expect(state.ok).toBe(true);
      expect(state.prompt.key).toBe(KEY);
      expect(state.prompt.revision).toBe(original.revision);
      expect(Array.isArray(state.prompt.versions)).toBe(true);
    });

    it("存在しないキーはエラーを返す", async () => {
      const result = await registry.callTool<{ ok: boolean }>("get_ai_prompt", {
        key: "no-such-prompt",
      });
      expect(result.ok).toBe(false);
    });
  });

  describe("save_ai_prompt", () => {
    it("actor が未設定だと保存せずエラーを返す", async () => {
      const before = await getState();
      const result = await registry.callTool<MutationResult>("save_ai_prompt", {
        key: KEY,
        content: before.prompt.defaultContent,
        changeNote: "mcp test",
        expectedRevision: before.prompt.revision,
      });

      expect(result.ok).toBe(false);
      expect(result.error).toContain("ADMIN_MCP_ACTOR_ID");
      const after = await getState();
      expect(after.prompt.revision).toBe(before.prompt.revision);
      expect(after.prompt.versions).toHaveLength(before.prompt.versions.length);
    });

    it("actor を created_by と audit_logs.actor_id に記録し、公開版は変えない", async () => {
      const before = await getState();

      const result = await registry.callTool<MutationResult>(
        "save_ai_prompt",
        {
          key: KEY,
          content: before.prompt.defaultContent,
          changeNote: "mcp test save",
          expectedRevision: before.prompt.revision,
        },
        { actorId }
      );

      expect(result.ok).toBe(true);
      expect(result.revision).toBe(before.prompt.revision + 1);
      expect(result.version?.createdBy).toBe(actorId);
      const after = await getState();
      expect(after.prompt.publishedVersionId).toBe(
        before.prompt.publishedVersionId
      );
      const { data: logs } = await adminClient
        .from("audit_logs")
        .select("action, entity_id")
        .eq("actor_id", actorId)
        .eq("metadata->>version_id", result.version?.id ?? "");
      expect(logs).toEqual([
        { action: "ai_prompt_version_saved", entity_id: promptId },
      ]);
    });

    it("expectedRevision が古いと競合を返す", async () => {
      const before = await getState();

      const result = await registry.callTool<MutationResult>(
        "save_ai_prompt",
        {
          key: KEY,
          content: before.prompt.defaultContent,
          changeNote: "mcp test stale",
          expectedRevision: before.prompt.revision + 100,
        },
        { actorId }
      );

      expect(result.ok).toBe(false);
      expect(result.conflict).toBe(true);
    });
  });

  describe("publish_ai_prompt", () => {
    it("actor が未設定だと公開せずエラーを返す", async () => {
      const result = await registry.callTool<MutationResult>(
        "publish_ai_prompt",
        {
          key: KEY,
          versionId: "00000000-0000-4000-8000-000000000000",
          changeNote: "mcp test",
          expectedRevision: original.revision,
        }
      );

      expect(result.ok).toBe(false);
      expect(result.error).toContain("ADMIN_MCP_ACTOR_ID");
    });

    it("保存した版を公開し、audit_logs に actor を記録する", async () => {
      const before = await getState();
      const saved = await registry.callTool<MutationResult>(
        "save_ai_prompt",
        {
          key: KEY,
          content: before.prompt.defaultContent,
          changeNote: "mcp test save",
          expectedRevision: before.prompt.revision,
        },
        { actorId }
      );
      const versionId = saved.version?.id ?? "";

      const stale = await registry.callTool<MutationResult>(
        "publish_ai_prompt",
        {
          key: KEY,
          versionId,
          changeNote: "mcp test stale publish",
          expectedRevision: before.prompt.revision,
        },
        { actorId }
      );
      expect(stale.ok).toBe(false);
      expect(stale.conflict).toBe(true);

      const published = await registry.callTool<MutationResult>(
        "publish_ai_prompt",
        {
          key: KEY,
          versionId,
          changeNote: "mcp test publish",
          expectedRevision: saved.revision ?? -1,
        },
        { actorId }
      );
      expect(published.ok).toBe(true);
      expect((await getState()).prompt.publishedVersionId).toBe(versionId);
      const { data: logs } = await adminClient
        .from("audit_logs")
        .select("action")
        .eq("actor_id", actorId)
        .eq("action", "ai_prompt_version_published")
        .eq("metadata->>version_id", versionId);
      expect(logs).toHaveLength(1);
    });
  });

  describe("preview_ai_prompt", () => {
    it("変数を持たないプロンプトはそのまま見せる", async () => {
      const result = await registry.callTool<{
        ok: boolean;
        content?: string;
      }>("preview_ai_prompt", {
        key: "interview-persona",
        content: "テスト用の人物像",
      });
      expect(result.ok).toBe(true);
      expect(result.content).toBe("テスト用の人物像");
    });

    it("必須変数が足りない本文はエラーを返す", async () => {
      const result = await registry.callTool<{ ok: boolean; error?: string }>(
        "preview_ai_prompt",
        { key: KEY, content: "変数なし" }
      );
      expect(result.ok).toBe(false);
    });
  });
});
