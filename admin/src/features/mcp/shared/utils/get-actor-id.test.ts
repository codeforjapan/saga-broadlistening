import { describe, expect, it } from "vitest";
import { getActorId } from "./get-actor-id";

describe("getActorId", () => {
  it("authInfo.extra.actorId を返す", () => {
    expect(getActorId({ authInfo: { extra: { actorId: "abc" } } })).toBe("abc");
  });

  it("authInfo や extra がなければエラー", () => {
    expect(() => getActorId(undefined)).toThrow();
    expect(() => getActorId({})).toThrow();
    expect(() => getActorId({ authInfo: {} })).toThrow();
  });

  it("空文字や文字列でない値はエラー", () => {
    expect(() =>
      getActorId({ authInfo: { extra: { actorId: "" } } })
    ).toThrow();
    expect(() => getActorId({ authInfo: { extra: { actorId: 1 } } })).toThrow();
  });
});
