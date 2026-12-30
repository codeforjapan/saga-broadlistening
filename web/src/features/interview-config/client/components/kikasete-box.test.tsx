// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { KikaseteDisplay } from "../../shared/utils/kikasete-start";
import { KikaseteBox } from "./kikasete-box";

const CLOSED_LABEL = "ご意見の受付は終了しました";

function renderBox(display: KikaseteDisplay) {
  return render(
    <KikaseteBox
      prompt="若者支援について、あなたの経験や考えを聞かせてください"
      durationLabel={null}
      participantLabel="64人が参加"
      {...display}
    />
  );
}

/** カードの中の押せるものを、文言と遷移先の組で返す */
function links() {
  return screen
    .queryAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);
}

describe("KikaseteBox", () => {
  it("募集中・未回答: 「あなたの声を見る」は押せない文字で出す", () => {
    renderBox({
      start: { kind: "link", href: "/interviews/youth" },
      yourVoice: { kind: "disabled" },
    });
    expect(links()).toEqual([["はじめる", "/interviews/youth"]]);
    expect(screen.getByText("あなたの声を見る")).toBeInTheDocument();
    expect(screen.queryByText(CLOSED_LABEL)).not.toBeInTheDocument();
  });

  it("受付終了・未回答: 押せるものを1つも出さない", () => {
    renderBox({ start: { kind: "closed" }, yourVoice: { kind: "hidden" } });
    expect(links()).toEqual([]);
    expect(screen.getByText(CLOSED_LABEL)).toBeInTheDocument();
    expect(screen.queryByText("あなたの声を見る")).not.toBeInTheDocument();
  });

  it("受付終了・回答済み: 押せるのは「あなたの声を見る」だけ", () => {
    renderBox({
      start: { kind: "closed" },
      yourVoice: { kind: "link", href: "/report/r1" },
    });
    expect(links()).toEqual([["あなたの声を見る", "/report/r1"]]);
    expect(screen.getByText(CLOSED_LABEL)).toBeInTheDocument();
  });

  it("まとめ公開後・回答済み: 受付終了の注記を添えて、まとめと本人の声へ送る", () => {
    renderBox({
      start: { kind: "result", href: "/interviews/youth/summary" },
      yourVoice: { kind: "link", href: "/report/r1" },
    });
    expect(links()).toEqual([
      ["みんなの声を見る", "/interviews/youth/summary"],
      ["あなたの声を見る", "/report/r1"],
    ]);
    expect(screen.getByText(CLOSED_LABEL)).toBeInTheDocument();
  });

  it("アプリからの回答方法の案内にしても、「あなたの声を見る」は出す", () => {
    renderBox({
      start: {
        kind: "guide",
        participation: { kind: "guide", themeName: "若者支援", providers: [] },
      },
      yourVoice: { kind: "link", href: "/report/r1" },
    });
    expect(screen.getByText("アプリから回答する方法")).toBeInTheDocument();
    expect(links()).toEqual([["あなたの声を見る", "/report/r1"]]);
  });
});
