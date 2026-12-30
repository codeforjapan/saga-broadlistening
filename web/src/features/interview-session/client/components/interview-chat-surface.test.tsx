// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RUBY_TARGET_SELECTOR } from "@/lib/rubyful/initializer";
import { InterviewChatSurface } from "./interview-chat-surface";

describe("InterviewChatSurface", () => {
  it("中の発言や声のまとめを、ふりがなの変換の対象にしない", () => {
    render(
      <main>
        <p>枠の外の文</p>
        <InterviewChatSurface data-interview-chat-start="">
          <p>AI の発言</p>
          <ul>
            <li>声のまとめ</li>
          </ul>
          <span>考え中...</span>
        </InterviewChatSurface>
      </main>
    );

    const texts = [...document.querySelectorAll(RUBY_TARGET_SELECTOR)].map(
      (element) => element.textContent
    );

    expect(texts).toEqual(["枠の外の文"]);
  });
});
