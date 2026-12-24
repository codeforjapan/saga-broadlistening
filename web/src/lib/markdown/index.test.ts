import { Children, createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseMarkdown } from "./index";

/** 描画せずに、要素のコンポーネント名を集める（ヒントは Cookie を読むので描画できない） */
function collectComponentNames(node: ReactNode): string[] {
  return Children.toArray(node).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [];
    const names = typeof child.type === "function" ? [child.type.name] : [];
    return [...names, ...collectComponentNames(child.props.children)];
  });
}

// 長押しの案内は3つ目の見出しの前に入るので、見出しを3つ置く
const THREE_SECTIONS = [1, 2, 3]
  .map((n) => `## 見出し${n}\n\n本文${n}`)
  .join("\n\n");

describe("parseMarkdown", () => {
  it("should not allow malicious iframe elements", async () => {
    const markdown = `<iframe src="https://malicious.com/evil" onload="alert('XSS')"></iframe>

https://www.youtube.com/watch?v=safe123`;

    const result = await parseMarkdown(markdown);
    const html = renderToStaticMarkup(result);

    // 悪意のあるiframeは削除され、YouTube埋め込みだけが残ることを確認
    expect(html).not.toContain("malicious.com");
    expect(html).not.toContain("onload");
    expect(html).toContain('src="https://www.youtube.com/embed/safe123"');
  });

  it("本文の途中に使い方のヒントを差し込む", async () => {
    const result = await parseMarkdown(THREE_SECTIONS);

    expect(collectComponentNames(result)).toEqual([
      "LongPressSection",
      "DifficultyInfoCard",
    ]);
  });

  it("injectHints が false ならヒントを差し込まない", async () => {
    const result = await parseMarkdown(THREE_SECTIONS, {
      injectHints: false,
    });

    expect(collectComponentNames(result)).toEqual([]);
    expect(renderToStaticMarkup(result)).toContain("本文3");
  });

  it("components で見出しの表示を差し替える", async () => {
    const result = await parseMarkdown("## 見出し", {
      injectHints: false,
      components: { h2: ({ children }) => createElement("h3", null, children) },
    });

    expect(renderToStaticMarkup(result)).toContain("<h3>見出し</h3>");
  });
});
