import { describe, expect, it } from "vitest";
import { USER_PROFILE_OPTIONS } from "../constants/user-profile-options";
import { parseUserProfileInput } from "./parse-user-profile-input";

const parse = (input: unknown) =>
  parseUserProfileInput(input, USER_PROFILE_OPTIONS);

describe("parseUserProfileInput", () => {
  it("すべて選択肢にある値なら、保存する形にする", () => {
    expect(
      parse({
        ageGroup: "90s_over",
        gender: "female",
        area: "outside_saga_city",
        priorSubmission: "yes",
      })
    ).toEqual({
      ageGroup: "90s_over",
      gender: "female",
      area: "outside_saga_city",
      hasPriorSubmission: true,
    });
  });

  it("選んだ項目だけを返し、ほかの項目のキーは入れない", () => {
    expect(parse({ gender: "male" })).toStrictEqual({ gender: "male" });
    expect(parse({})).toStrictEqual({});
  });

  it("「ない」は false にする", () => {
    expect(parse({ priorSubmission: "no" })).toStrictEqual({
      hasPriorSubmission: false,
    });
  });

  it("「回答しない」は専用のコードのまま残す", () => {
    expect(parse({ gender: "no_answer", area: "no_answer" })).toStrictEqual({
      gender: "no_answer",
      area: "no_answer",
    });
  });

  it.each([
    ["ageGroup", "60s_over"],
    ["gender", "unknown"],
    ["area", "saga_city"],
    ["priorSubmission", "true"],
    ["ageGroup", 20],
    ["ageGroup", null],
  ])("%s が選択肢にない値（%s）なら null を返す", (name, value) => {
    expect(parse({ gender: "male", [name]: value })).toBeNull();
  });

  it.each([
    [null],
    [undefined],
    [[]],
    [1],
    ["20s"],
  ])("オブジェクトでない入力（%j）は null を返す", (input) => {
    expect(parse(input)).toBeNull();
  });
});
