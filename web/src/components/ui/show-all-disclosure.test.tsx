// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ShowAllDisclosure } from "./show-all-disclosure";

const scrollIntoView = vi.fn();

describe("ShowAllDisclosure", () => {
  beforeEach(() => {
    scrollIntoView.mockClear();
    // jsdom にはないので用意する
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    render(
      <ShowAllDisclosure openLabel="12件すべて見る" closeLabel="閉じる">
        <a href="/topics/4">4件目</a>
        <a href="/topics/5">5件目</a>
      </ShowAllDisclosure>
    );
  });

  it("はじめは残りを隠す", () => {
    expect(screen.getByText("4件目")).not.toBeVisible();
    expect(
      screen.getByRole("button", { name: "12件すべて見る" })
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("押すと同じ場所で開き、もう一度押すと閉じてボタンを見える位置に戻す", () => {
    fireEvent.click(screen.getByRole("button"));

    expect(screen.getByText("4件目")).toBeVisible();
    const closeButton = screen.getByRole("button", { name: "閉じる" });
    expect(closeButton).toHaveAttribute("aria-expanded", "true");
    expect(scrollIntoView).not.toHaveBeenCalled();
    // ボタンより前に開くので、続きから読めるように最初の1件へ移す
    expect(screen.getByText("4件目")).toHaveFocus();

    fireEvent.click(closeButton);

    expect(screen.getByText("4件目")).not.toBeVisible();
    expect(
      screen.getByRole("button", { name: "12件すべて見る" })
    ).toHaveAttribute("aria-expanded", "false");
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
