import { describe, expect, it } from "vitest";
import {
  parseUserProfileInput,
  toUserProfileFormValues,
} from "./parse-user-profile-input";

const options = {
  ageGroup: [
    { value: "10s", label: "10代以下" },
    { value: "20s", label: "20代" },
  ],
  gender: [
    { value: "female", label: "女性" },
    { value: "no_answer", label: "回答しない" },
  ],
  area: [
    { value: "city", label: "市内" },
    { value: "outside", label: "市外" },
  ],
  priorSubmission: [
    { value: "yes", label: "ある" },
    { value: "no", label: "ない" },
  ],
};

const emptyProfile = {
  ageGroup: null,
  gender: null,
  area: null,
  hasPriorSubmission: null,
};

describe("parseUserProfileInput", () => {
  it("すべて選択肢にある値なら、そのまま保存する形にする", () => {
    expect(
      parseUserProfileInput(
        {
          ageGroup: "20s",
          gender: "female",
          area: "city",
          priorSubmission: "yes",
        },
        options
      )
    ).toEqual({
      ageGroup: "20s",
      gender: "female",
      area: "city",
      hasPriorSubmission: true,
    });
  });

  it("未選択（undefined・null・空文字）は null にする", () => {
    expect(parseUserProfileInput({}, options)).toEqual(emptyProfile);
    expect(
      parseUserProfileInput(
        { ageGroup: null, gender: "", area: "", priorSubmission: "" },
        options
      )
    ).toEqual(emptyProfile);
  });

  it("一部だけ選んだ場合は、選んだ項目だけ値が入る", () => {
    expect(parseUserProfileInput({ area: "outside" }, options)).toEqual({
      ...emptyProfile,
      area: "outside",
    });
  });

  it("「ない」は false にして、未選択の null と区別する", () => {
    expect(parseUserProfileInput({ priorSubmission: "no" }, options)).toEqual({
      ...emptyProfile,
      hasPriorSubmission: false,
    });
  });

  it("「回答しない」は専用のコードのまま残し、未選択の null と区別する", () => {
    expect(parseUserProfileInput({ gender: "no_answer" }, options)).toEqual({
      ...emptyProfile,
      gender: "no_answer",
    });
  });

  it.each([
    ["ageGroup", "70s"],
    ["gender", "unknown"],
    ["area", "unknown"],
    ["priorSubmission", "true"],
  ])("%s が選択肢にないコードなら null を返す", (name, value) => {
    expect(
      parseUserProfileInput({ ageGroup: "10s", [name]: value }, options)
    ).toBeNull();
  });

  it("文字列でない値は null を返す", () => {
    expect(parseUserProfileInput({ ageGroup: 20 }, options)).toBeNull();
  });
});

describe("toUserProfileFormValues", () => {
  it("保存済みの属性を選択肢の値にする", () => {
    expect(
      toUserProfileFormValues(
        {
          ageGroup: "10s",
          gender: "no_answer",
          area: "outside",
          hasPriorSubmission: false,
        },
        options
      )
    ).toEqual({
      ageGroup: "10s",
      gender: "no_answer",
      area: "outside",
      priorSubmission: "no",
    });
  });

  it("未回答の項目は空文字にする", () => {
    expect(toUserProfileFormValues(emptyProfile, options)).toEqual({
      ageGroup: "",
      gender: "",
      area: "",
      priorSubmission: "",
    });
  });

  it("前の選択肢で保存した値だけを未選択に戻し、そのまま保存できる形にする", () => {
    const values = toUserProfileFormValues(
      {
        ageGroup: "60s_over",
        gender: "female",
        area: "saga_city",
        hasPriorSubmission: true,
      },
      options
    );

    expect(values).toEqual({
      ageGroup: "",
      gender: "female",
      area: "",
      priorSubmission: "yes",
    });
    expect(parseUserProfileInput(values, options)).toEqual({
      ageGroup: null,
      gender: "female",
      area: null,
      hasPriorSubmission: true,
    });
  });
});
