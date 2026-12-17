import { describe, expect, it } from "vitest";
import { safeNextPath } from "./safe-next-path";

describe("safeNextPath", () => {
  it("同じオリジンの相対パスはそのまま返す", () => {
    expect(safeNextPath("/oauth/consent?authorization_id=abc")).toBe(
      "/oauth/consent?authorization_id=abc"
    );
    expect(safeNextPath("/bills")).toBe("/bills");
  });

  it("未指定・空文字は null", () => {
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
    expect(safeNextPath("")).toBeNull();
  });

  it("絶対 URL やプロトコル相対 URL は null", () => {
    expect(safeNextPath("https://evil.example.com")).toBeNull();
    expect(safeNextPath("//evil.example.com")).toBeNull();
    expect(safeNextPath("/\\evil.example.com")).toBeNull();
    expect(safeNextPath("javascript:alert(1)")).toBeNull();
  });

  it("制御文字を含むものは null", () => {
    expect(safeNextPath("/bills\nSet-Cookie: x")).toBeNull();
    expect(safeNextPath("/bills\t")).toBeNull();
  });

  it("ログイン画面への戻りはループするので null", () => {
    expect(safeNextPath("/login")).toBeNull();
    expect(safeNextPath("/login?error=x")).toBeNull();
  });
});
