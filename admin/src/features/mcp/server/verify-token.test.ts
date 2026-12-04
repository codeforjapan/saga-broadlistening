import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verifyMcpToken } from "./verify-token";

describe("verifyMcpToken", () => {
  const originalToken = process.env.ADMIN_MCP_TOKEN;
  const originalActorId = process.env.ADMIN_MCP_ACTOR_ID;
  const actorId = "6f1c2a4e-8b3d-4c5e-9f70-1a2b3c4d5e6f";

  beforeEach(() => {
    process.env.ADMIN_MCP_TOKEN = "test-token";
    delete process.env.ADMIN_MCP_ACTOR_ID;
  });

  afterEach(() => {
    restoreEnv("ADMIN_MCP_TOKEN", originalToken);
    restoreEnv("ADMIN_MCP_ACTOR_ID", originalActorId);
  });

  it("正しいBearerトークンでAuthInfoを返す", async () => {
    const req = new Request("http://localhost/api/mcp");
    const result = await verifyMcpToken(req, "test-token");

    expect(result).toEqual({
      token: "test-token",
      clientId: "mirai-gikai-content-agent",
      scopes: ["bills:write", "tags:write"],
      extra: { actorId: null },
    });
  });

  it("ADMIN_MCP_ACTOR_ID を AuthInfo.extra.actorId に載せる", async () => {
    process.env.ADMIN_MCP_ACTOR_ID = actorId;
    const req = new Request("http://localhost/api/mcp");
    const result = await verifyMcpToken(req, "test-token");
    expect(result?.extra).toEqual({ actorId });
  });

  it("ADMIN_MCP_ACTOR_ID が UUID でなければ actorId は null", async () => {
    process.env.ADMIN_MCP_ACTOR_ID = "not-a-uuid";
    const req = new Request("http://localhost/api/mcp");
    const result = await verifyMcpToken(req, "test-token");
    expect(result?.extra).toEqual({ actorId: null });
  });

  it("誤ったトークンだとundefinedを返す", async () => {
    const req = new Request("http://localhost/api/mcp");
    expect(await verifyMcpToken(req, "wrong")).toBeUndefined();
  });

  it("トークン長が違う場合もundefinedを返す", async () => {
    const req = new Request("http://localhost/api/mcp");
    expect(await verifyMcpToken(req, "test-token-longer")).toBeUndefined();
  });

  it("トークン未指定だとundefinedを返す", async () => {
    const req = new Request("http://localhost/api/mcp");
    expect(await verifyMcpToken(req)).toBeUndefined();
  });

  it("環境変数が未設定ならundefinedを返す", async () => {
    delete process.env.ADMIN_MCP_TOKEN;
    const req = new Request("http://localhost/api/mcp");
    expect(await verifyMcpToken(req, "any")).toBeUndefined();
  });

  it("環境変数が空文字ならundefinedを返す", async () => {
    process.env.ADMIN_MCP_TOKEN = "";
    const req = new Request("http://localhost/api/mcp");
    expect(await verifyMcpToken(req, "")).toBeUndefined();
  });
});

function restoreEnv(key: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = value;
  }
}
