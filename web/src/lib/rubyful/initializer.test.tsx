// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RUBY_TARGET_SELECTOR, RubyfulInitializer } from "./initializer";

const sendGAEventMock = vi.hoisted(() => vi.fn());

vi.mock("@next/third-parties/google", () => ({
  sendGAEvent: sendGAEventMock,
}));
vi.mock("next/script", () => ({
  default: () => null,
}));

beforeEach(() => {
  localStorage.clear();
  sendGAEventMock.mockClear();
});

describe("RubyfulInitializer", () => {
  it("マウント時にふりがな表示の現在値をGAへ送る", () => {
    localStorage.setItem("rubyful-enabled", "true");
    render(<RubyfulInitializer />);

    expect(sendGAEventMock).toHaveBeenCalledWith("event", "furigana_state", {
      enabled: true,
    });
  });

  it("localStorage未設定時はfalseで送る", () => {
    render(<RubyfulInitializer />);

    expect(sendGAEventMock).toHaveBeenCalledWith("event", "furigana_state", {
      enabled: false,
    });
  });
});

describe("RUBY_TARGET_SELECTOR", () => {
  it("main の中の文章だけを選び、data-no-ruby とその中は選ばない", () => {
    document.body.innerHTML = `
      <p>ヘッダー</p>
      <main>
        <h1>見出し</h1>
        <p>本文</p>
        <ul data-no-ruby>
          <li><p>本人だけの文</p><span>公開設定</span></li>
        </ul>
        <p data-no-ruby>本人だけの段落</p>
      </main>`;

    const texts = [...document.querySelectorAll(RUBY_TARGET_SELECTOR)].map(
      (element) => element.textContent
    );

    expect(texts).toEqual(["見出し", "本文"]);
  });
});
