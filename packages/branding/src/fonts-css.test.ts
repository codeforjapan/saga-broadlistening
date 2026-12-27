import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEME_NAMES } from "./theme-types";
import { resolveTheme } from "./themes";
import { FONT_FAMILIES } from "./typography";

const fontsCssUrl = new URL("../fonts.css", import.meta.url);
const fontFaces =
  readFileSync(fontsCssUrl, "utf8").match(/@font-face \{[^}]*\}/g) ?? [];

describe("fonts.css（半角カナの補助フォント #332）", () => {
  it("書体の指定で使う補助フォントをすべて定義している", () => {
    const stacks = [
      ...Object.values(FONT_FAMILIES),
      ...THEME_NAMES.map((theme) => resolveTheme(theme).headingFont),
    ].join(", ");
    const usedNames = new Set(stacks.match(/[^',]+ HwKana/g));
    const definedNames = fontFaces.map(
      (face) => face.match(/font-family: "([^"]+)"/)?.[1]
    );

    expect(new Set(definedNames)).toEqual(usedNames);
  });

  it("半角カナがあるページでだけ読み込まれるよう、範囲を絞っている", () => {
    for (const face of fontFaces) {
      expect(face).toContain("unicode-range: U+FF61-FF9F;");
    }
  });

  it("参照するフォントファイルがある", () => {
    for (const face of fontFaces) {
      const path = face.match(/url\("([^"]+)"\)/)?.[1] ?? "";
      expect(existsSync(new URL(path, fontsCssUrl)), path).toBe(true);
    }
  });
});
