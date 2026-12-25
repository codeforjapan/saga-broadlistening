import { describe, expect, it } from "vitest";
import { toFullWidthKana } from "./to-full-width-kana";

describe("toFullWidthKana", () => {
  it.each([
    ["半濁点付きの半角カナ", "ﾄﾋﾟｯｸｽ#1 若者支援", "トピックス#1 若者支援"],
    ["濁点付きの半角カナ", "ｶﾞｲﾄﾞ", "ガイド"],
    ["半角の句読点・かっこ・長音", "｢ﾃﾞｰﾀ｣､･｡", "「データ」、・。"],
  ])("%sを全角にする", (_, input, expected) => {
    expect(toFullWidthKana(input)).toBe(expected);
  });

  it.each([
    ["全角英数字", "ＡＢＣ１２３"],
    ["全角スペース", "トピックス　若者支援"],
    ["全角カナ", "トピックス"],
    ["空文字", ""],
  ])("%sは変えない", (_, input) => {
    expect(toFullWidthKana(input)).toBe(input);
  });
});
