import { describe, expect, it } from "vitest";
import { getActorId } from "./get-actor-id";

describe("getActorId", () => {
  it("authInfo.extra.actorId を返す", () => {
    expect(getActorId({ authInfo: { extra: { actorId: "abc" } } })).toBe("abc");
  });

  it("actorId が null なら null", () => {
    expect(getActorId({ authInfo: { extra: { actorId: null } } })).toBeNull();
  });

  it("authInfo や extra がなければ null", () => {
    expect(getActorId(undefined)).toBeNull();
    expect(getActorId({})).toBeNull();
    expect(getActorId({ authInfo: {} })).toBeNull();
  });

  it("文字列でない値は null", () => {
    expect(getActorId({ authInfo: { extra: { actorId: 1 } } })).toBeNull();
  });
});
