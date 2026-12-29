// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TopicDisclosure } from "./topic-disclosure";

const scrollIntoView = vi.fn();

describe("TopicDisclosure", () => {
  beforeEach(() => {
    scrollIntoView.mockClear();
    // jsdom にはないので用意する
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    render(
      <TopicDisclosure totalCount={12}>
        <a href="/topics/4">4件目のトピック</a>
        <a href="/topics/5">5件目のトピック</a>
      </TopicDisclosure>
    );
  });

  it("はじめは残りのトピックを隠し、開いたときの総数をボタンに出す", () => {
    expect(screen.getByText("4件目のトピック")).not.toBeVisible();
    expect(
      screen.getByRole("button", { name: "12トピックすべて見る" })
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("押すと同じ場所で開き、もう一度押すと閉じてボタンを見える位置に戻す", () => {
    fireEvent.click(screen.getByRole("button"));

    expect(screen.getByText("4件目のトピック")).toBeVisible();
    const closeButton = screen.getByRole("button", {
      name: "トピックを閉じる",
    });
    expect(closeButton).toHaveAttribute("aria-expanded", "true");
    expect(scrollIntoView).not.toHaveBeenCalled();
    // ボタンより前に開くので、続きから読めるように最初の1件へ移す
    expect(screen.getByText("4件目のトピック")).toHaveFocus();

    fireEvent.click(closeButton);

    expect(screen.getByText("4件目のトピック")).not.toBeVisible();
    expect(
      screen.getByRole("button", { name: "12トピックすべて見る" })
    ).toHaveAttribute("aria-expanded", "false");
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
