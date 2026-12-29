// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TopicOpinionList } from "./topic-opinion-list";

const opinions = Array.from({ length: 7 }, (_, index) => ({
  id: `opinion-${index + 1}`,
  title: `見出し${index + 1}`,
  // 「リモート」は、はじめは隠れている6件目と7件目にだけ入れる
  content: index >= 5 ? "リモートで働きたい。" : "市内で働きたい。",
  created_at: "2026-10-03T03:00:00Z",
}));

const visibleTitles = () =>
  screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);
const input = () => screen.getByRole("searchbox");
const type = (value: string) =>
  fireEvent.change(input(), { target: { value } });

describe("TopicOpinionList", () => {
  it("はじめは5件だけ見せ、残りはボタンで開く", () => {
    render(<TopicOpinionList opinions={opinions} />);
    expect(visibleTitles()).toHaveLength(5);

    fireEvent.click(screen.getByRole("button", { name: "すべて見る（7件）" }));

    expect(visibleTitles()).toHaveLength(7);
    expect(screen.getByRole("button", { name: "閉じる" })).toBeVisible();
  });

  it("5件以下なら開閉のボタンを出さない", () => {
    render(<TopicOpinionList opinions={opinions.slice(0, 5)} />);
    expect(visibleTitles()).toHaveLength(5);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("隠れている意見からも探し、件数と一致した部分を示す", () => {
    render(<TopicOpinionList opinions={opinions} />);
    type(" リモート ");

    expect(screen.getByRole("status")).toHaveTextContent(
      "「リモート」を含む意見 2件"
    );
    expect(visibleTitles()).toEqual(["見出し6", "見出し7"]);
    expect(screen.getAllByText("リモート", { selector: "mark" })).toHaveLength(
      2
    );
    expect(
      screen.queryByRole("button", { name: /すべて見る/ })
    ).not.toBeInTheDocument();
  });

  it("含む意見がなければそう伝え、ボタンで全体の表示に戻す", () => {
    render(<TopicOpinionList opinions={opinions} />);
    type("カフェ");

    expect(screen.getByRole("status")).toHaveTextContent(
      "「カフェ」を含む意見はありません"
    );
    expect(visibleTitles()).toEqual([]);

    fireEvent.click(screen.getByText("絞り込みを消す"));

    expect(input()).toHaveValue("");
    expect(input()).toHaveFocus();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(visibleTitles()).toHaveLength(5);
  });

  it("入力欄の✕でも全体の表示に戻す", () => {
    render(<TopicOpinionList opinions={opinions} />);
    type("リモート");
    fireEvent.click(screen.getByRole("button", { name: "絞り込みを消す" }));
    expect(input()).toHaveValue("");
    expect(visibleTitles()).toHaveLength(5);
  });

  it("かな漢字変換の途中では絞り込まず、確定したら絞り込む", () => {
    render(<TopicOpinionList opinions={opinions} />);
    fireEvent.compositionStart(input());
    fireEvent.input(input(), {
      target: { value: "りもーt" },
      isComposing: true,
    });

    expect(input()).toHaveValue("りもーt");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(visibleTitles()).toHaveLength(5);

    fireEvent.input(input(), {
      target: { value: "リモート" },
      isComposing: true,
    });
    fireEvent.compositionEnd(input());

    expect(visibleTitles()).toEqual(["見出し6", "見出し7"]);
  });

  it("確定した文字が input より先に compositionend で届いても、入力欄と結果がそろう", () => {
    render(<TopicOpinionList opinions={opinions} />);
    fireEvent.compositionStart(input());
    fireEvent.input(input(), {
      target: { value: "りもーと" },
      isComposing: true,
    });
    fireEvent.compositionEnd(input(), { target: { value: "リモート" } });
    fireEvent.input(input());

    expect(input()).toHaveValue("リモート");
    expect(visibleTitles()).toEqual(["見出し6", "見出し7"]);
  });
});
