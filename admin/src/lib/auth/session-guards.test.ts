import { describe, expect, it } from "vitest";
import { isOAuthClientToken, isUserBanned } from "./session-guards";

describe("isOAuthClientToken", () => {
  it("client_id があれば OAuth のトークン", () => {
    expect(isOAuthClientToken({ client_id: "abc" })).toBe(true);
  });

  it("client_id がない・空なら管理画面のセッション", () => {
    expect(isOAuthClientToken({ sub: "x" })).toBe(false);
    expect(isOAuthClientToken({ client_id: "" })).toBe(false);
    expect(isOAuthClientToken(null)).toBe(false);
    expect(isOAuthClientToken(undefined)).toBe(false);
  });
});

describe("isUserBanned", () => {
  const now = new Date("2026-12-07T00:00:00Z");

  it("banned_until が未来なら停止中", () => {
    expect(isUserBanned({ banned_until: "2026-12-08T00:00:00Z" }, now)).toBe(
      true
    );
  });

  it("banned_until が過去・未設定なら停止中でない", () => {
    expect(isUserBanned({ banned_until: "2026-12-06T00:00:00Z" }, now)).toBe(
      false
    );
    expect(isUserBanned({}, now)).toBe(false);
    expect(isUserBanned({ banned_until: null }, now)).toBe(false);
    expect(isUserBanned(null, now)).toBe(false);
  });

  it("読めない値は安全側に倒して停止中とみなす", () => {
    expect(isUserBanned({ banned_until: "not a date" }, now)).toBe(true);
  });
});
