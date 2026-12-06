import { describe, expect, it } from "vitest";
import { parseMcpTokenClaims } from "./parse-mcp-token-claims";

const base = {
  sub: "6f1c2a4e-8b3d-4c5e-9f70-1a2b3c4d5e6f",
  client_id: "b58d5634-afb9-4027-abe6-5efefeb99e2d",
  role: "authenticated",
  aud: "authenticated",
  is_anonymous: false,
  exp: 1796599517,
};

describe("parseMcpTokenClaims", () => {
  it("OAuth で発行されたログインユーザーのトークンを通す", () => {
    expect(parseMcpTokenClaims(base)).toEqual({
      userId: base.sub,
      clientId: base.client_id,
      expiresAt: base.exp,
    });
  });

  it("aud が配列でも authenticated を含めば通す", () => {
    expect(
      parseMcpTokenClaims({ ...base, aud: ["authenticated", "other"] })
    ).not.toBeNull();
  });

  it("client_id がない（管理画面のセッション）トークンは拒否する", () => {
    const { client_id: _, ...session } = base;
    expect(parseMcpTokenClaims(session)).toBeNull();
    expect(parseMcpTokenClaims({ ...base, client_id: "" })).toBeNull();
  });

  it("sub がなければ拒否する", () => {
    expect(parseMcpTokenClaims({ ...base, sub: undefined })).toBeNull();
  });

  it("ログインユーザー以外のロールや aud は拒否する", () => {
    expect(parseMcpTokenClaims({ ...base, role: "anon" })).toBeNull();
    expect(parseMcpTokenClaims({ ...base, role: "service_role" })).toBeNull();
    expect(parseMcpTokenClaims({ ...base, aud: "other" })).toBeNull();
  });

  it("匿名ユーザーは拒否する", () => {
    expect(parseMcpTokenClaims({ ...base, is_anonymous: true })).toBeNull();
  });

  it("exp が数値でなければ expiresAt は undefined", () => {
    expect(
      parseMcpTokenClaims({ ...base, exp: "x" })?.expiresAt
    ).toBeUndefined();
  });
});
