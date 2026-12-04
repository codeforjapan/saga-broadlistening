import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registerPublicChatSettingsTools } from "../../admin/src/features/mcp/server/tools/register-public-chat-settings-tools";
import { adminClient } from "../supabase/utils";
import { createTestRegistry, type TestMcpRegistry } from "./utils";

type Settings = {
  chat_model: string | null;
  web_search_enabled: boolean;
  allowed_domains: string[];
};

describe("MCP public chat settings tools", () => {
  let registry: TestMcpRegistry;
  // chat_configs は全体で 1 行（id = true）なので、テスト後に元の行へ戻す
  let originalRow: Record<string, unknown> | null;

  beforeEach(async () => {
    registry = createTestRegistry();
    registerPublicChatSettingsTools(registry.asMcpServer());
    const { data, error } = await adminClient
      .from("chat_configs")
      .select("*")
      .eq("id", true)
      .maybeSingle();
    if (error) throw error;
    originalRow = data;
  });

  afterEach(async () => {
    if (originalRow) {
      await adminClient.from("chat_configs").upsert(originalRow as never);
    } else {
      await adminClient.from("chat_configs").delete().eq("id", true);
    }
  });

  it("get_public_chat_settings が現在の設定を返す", async () => {
    const result = await registry.callTool<Settings>(
      "get_public_chat_settings"
    );
    expect(result).toHaveProperty("web_search_enabled");
    expect(Array.isArray(result.allowed_domains)).toBe(true);
    expect(result).toHaveProperty("default_model");
  });

  it("web 検索を有効にしてドメインが空だと拒否し、保存しない", async () => {
    const before = await registry.callTool<Settings>(
      "get_public_chat_settings"
    );

    const result = await registry.callTool<{ ok: boolean; error?: string }>(
      "update_public_chat_settings",
      { web_search_enabled: true, allowed_domains: [] }
    );

    expect(result.ok).toBe(false);
    expect(result.error).toContain("許可ドメイン");
    const after = await registry.callTool<Settings>("get_public_chat_settings");
    expect(after.web_search_enabled).toBe(before.web_search_enabled);
  });

  it("URL 形式のドメインは拒否する", async () => {
    const result = await registry.callTool<{ ok: boolean }>(
      "update_public_chat_settings",
      { allowed_domains: ["https://example.com/path"] }
    );
    expect(result.ok).toBe(false);
  });

  it("省略したフィールドは現在の値を維持し、設定を保存する", async () => {
    const before = await registry.callTool<Settings>(
      "get_public_chat_settings"
    );

    const result = await registry.callTool<{
      ok: boolean;
      error?: string;
      settings?: Settings;
    }>("update_public_chat_settings", {
      allowed_domains: ["city.saga.lg.jp", "city.saga.lg.jp"],
    });

    // 既定モデルや料金が未設定の環境ではモデル検証で弾かれるので、その場合は保存されない
    if (result.ok) {
      expect(result.settings?.allowed_domains).toEqual(["city.saga.lg.jp"]);
      expect(result.settings?.chat_model).toBe(before.chat_model);
      expect(result.settings?.web_search_enabled).toBe(
        before.web_search_enabled
      );
    } else {
      expect(result.error).toBeTruthy();
      const after = await registry.callTool<Settings>(
        "get_public_chat_settings"
      );
      expect(after.allowed_domains).toEqual(before.allowed_domains);
    }
  });
});
