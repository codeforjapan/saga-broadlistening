import { describe, expect, it } from "vitest";
import { filterOpinions, splitByMatch } from "./opinion-search";

const opinions = [
  {
    id: "a",
    title: "リモートワークで残る",
    content: "家賃も安く満足している。",
  },
  {
    id: "b",
    title: "給与の差",
    content: "Web系の仕事とリモートの求人が少ない。",
  },
  { id: "c", title: "子育て", content: "短い時間で働きたい。" },
];
const idsOf = (query: string) =>
  filterOpinions(opinions, query).map(({ id }) => id);

describe("filterOpinions", () => {
  it("見出しか本文に言葉を含む意見だけを、もとの順のまま返す", () => {
    expect(idsOf("リモート")).toEqual(["a", "b"]);
    expect(idsOf("子育て")).toEqual(["c"]);
  });

  it("どの意見にも含まれなければ空を返す", () => {
    expect(idsOf("カフェ")).toEqual([]);
  });

  it("言葉が空なら全件を返す", () => {
    expect(idsOf("")).toEqual(["a", "b", "c"]);
  });

  it("全角と半角、大文字と小文字の違いを区別しない", () => {
    expect(idsOf("ｗｅｂ")).toEqual(["b"]);
    expect(idsOf("WEB")).toEqual(["b"]);
  });

  it("濁点が離れている文字でも、同じ言葉として探す", () => {
    const fullWidth = [{ title: "バス通学", content: "" }];
    const halfWidth = [{ title: "ﾊﾞｽ通学", content: "" }];
    expect(filterOpinions(fullWidth, "ﾊﾞｽ")).toEqual(fullWidth);
    expect(filterOpinions(halfWidth, "バス")).toEqual(halfWidth);
    expect(filterOpinions(fullWidth, "ハ\u3099ス")).toEqual(fullWidth);
  });

  it("見出しの終わりと本文の始まりをまたいで一致させない", () => {
    expect(idsOf("残る家賃")).toEqual([]);
  });

  it("正規表現の記号も、ただの文字として探す", () => {
    expect(idsOf(".*")).toEqual([]);
  });
});

describe("splitByMatch", () => {
  it("一致した部分とそれ以外に分ける", () => {
    expect(splitByMatch("短い時間やリモートで働ける", "リモート")).toEqual([
      { text: "短い時間や", isMatch: false },
      { text: "リモート", isMatch: true },
      { text: "で働ける", isMatch: false },
    ]);
  });

  it("一致した部分が先頭・末尾・複数あっても分ける", () => {
    expect(splitByMatch("仕事と家の仕事", "仕事")).toEqual([
      { text: "仕事", isMatch: true },
      { text: "と家の", isMatch: false },
      { text: "仕事", isMatch: true },
    ]);
  });

  it("改行を落とさない", () => {
    expect(splitByMatch("仕事\nと家", "家")).toEqual([
      { text: "仕事\nと", isMatch: false },
      { text: "家", isMatch: true },
    ]);
  });

  it("一致しない、または言葉が空なら、文をそのまま返す", () => {
    const whole = [{ text: "子育て", isMatch: false }];
    expect(splitByMatch("子育て", "仕事")).toEqual(whole);
    expect(splitByMatch("子育て", "")).toEqual(whole);
  });

  it("全角と半角が違っても、もとの文の表記のまま返す", () => {
    expect(splitByMatch("Ｗｅｂ系の仕事", "web")).toEqual([
      { text: "Ｗｅｂ", isMatch: true },
      { text: "系の仕事", isMatch: false },
    ]);
  });

  it("濁点が離れている文字も、濁点ごと一致した部分に含める", () => {
    expect(splitByMatch("朝のﾊﾞｽ通学", "バス")).toEqual([
      { text: "朝の", isMatch: false },
      { text: "ﾊﾞｽ", isMatch: true },
      { text: "通学", isMatch: false },
    ]);
  });

  it("比べる形で文字数が変わる文字があっても、位置がずれない", () => {
    expect(splitByMatch("㈱佐賀の𠮷野さん", "野")).toEqual([
      { text: "㈱佐賀の𠮷", isMatch: false },
      { text: "野", isMatch: true },
      { text: "さん", isMatch: false },
    ]);
    expect(splitByMatch("㈱佐賀", "株")).toEqual([
      { text: "㈱", isMatch: true },
      { text: "佐賀", isMatch: false },
    ]);
  });
});
