import { describe, expect, it } from "vitest";
import { parseActorId } from "./parse-actor-id";

describe("parseActorId", () => {
  const uuid = "6f1c2a4e-8b3d-4c5e-9f70-1a2b3c4d5e6f";

  it("UUID ならそのまま返す", () => {
    expect(parseActorId(uuid)).toBe(uuid);
  });

  it("前後の空白を除く", () => {
    expect(parseActorId(`  ${uuid}\n`)).toBe(uuid);
  });

  it("未設定なら null", () => {
    expect(parseActorId(undefined)).toBeNull();
  });

  it("空文字・空白のみなら null", () => {
    expect(parseActorId("")).toBeNull();
    expect(parseActorId("   ")).toBeNull();
  });

  it("UUID でなければ null", () => {
    expect(parseActorId("admin@example.com")).toBeNull();
  });
});
