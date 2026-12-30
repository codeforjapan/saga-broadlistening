import { describe, expect, it } from "vitest";
import {
  EMPTY_USER_PROFILE_FORM_VALUES,
  USER_PROFILE_OPTIONS,
} from "../constants/user-profile-options";
import { toUserProfileFormValues } from "./to-user-profile-form-values";

describe("toUserProfileFormValues", () => {
  it("保存済みの属性を選択肢の値にする", () => {
    expect(
      toUserProfileFormValues(
        {
          ageGroup: "10s",
          gender: "no_answer",
          area: "saga_city_north",
          hasPriorSubmission: false,
        },
        USER_PROFILE_OPTIONS
      )
    ).toEqual({
      ageGroup: "10s",
      gender: "no_answer",
      area: "saga_city_north",
      priorSubmission: "no",
    });
  });

  it("未回答の項目は空文字にする", () => {
    expect(
      toUserProfileFormValues(
        { ageGroup: null, gender: null, area: null, hasPriorSubmission: null },
        USER_PROFILE_OPTIONS
      )
    ).toEqual(EMPTY_USER_PROFILE_FORM_VALUES);
  });

  it("前の選択肢で保存した値だけを未選択にする", () => {
    expect(
      toUserProfileFormValues(
        {
          ageGroup: "60s_over",
          gender: "female",
          area: "saga_city",
          hasPriorSubmission: true,
        },
        USER_PROFILE_OPTIONS
      )
    ).toEqual({
      ageGroup: "",
      gender: "female",
      area: "",
      priorSubmission: "yes",
    });
  });
});
