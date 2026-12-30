import { describe, expect, it } from "vitest";
import { resolveKikaseteDisplay } from "./kikasete-start";

const SUMMARY_HREF = "/interviews/youth/summary";

const base = {
  startHref: "/interviews/youth",
  participation: { kind: "allowed" } as const,
};

const guide = {
  kind: "guide" as const,
  themeName: "若者支援",
  providers: [],
};

describe("resolveKikaseteDisplay", () => {
  it.each([
    ["① 募集中・未回答", true, false, null, "link", "disabled"],
    ["② 募集中・回答済み", true, false, "/report/r1", "link", "link"],
    ["③ 受付終了・未回答", false, false, null, "closed", "hidden"],
    ["④ 受付終了・回答済み", false, false, "/report/r1", "closed", "link"],
    ["⑤ まとめ公開後・未回答", false, true, null, "result", "hidden"],
    ["⑥ まとめ公開後・回答済み", false, true, "/report/r1", "result", "link"],
    ["募集中でまとめ公開中は①扱い", true, true, null, "link", "disabled"],
  ] as const)("%s", (_, isOpen, hasPublishedSummary, yourReportHref, start, yourVoice) => {
    const display = resolveKikaseteDisplay({
      ...base,
      isOpen,
      summaryHref: hasPublishedSummary ? SUMMARY_HREF : null,
      yourReportHref,
    });
    expect(display.start.kind).toBe(start);
    expect(display.yourVoice.kind).toBe(yourVoice);
  });

  it("「はじめる」は扉、「あなたの声を見る」は本人の声のページへ送る", () => {
    expect(
      resolveKikaseteDisplay({
        ...base,
        isOpen: true,
        summaryHref: SUMMARY_HREF,
        yourReportHref: "/report/r1",
      })
    ).toEqual({
      start: { kind: "link", href: "/interviews/youth" },
      yourVoice: { kind: "link", href: "/report/r1" },
    });
  });

  it("⑤⑥ はまとめへ送る", () => {
    expect(
      resolveKikaseteDisplay({
        ...base,
        isOpen: false,
        summaryHref: SUMMARY_HREF,
        yourReportHref: null,
      }).start
    ).toEqual({ kind: "result", href: SUMMARY_HREF });
  });

  it("参加条件を満たさなければ、募集中のときだけアプリからの回答方法の案内にする", () => {
    const resolve = (isOpen: boolean, summaryHref: string | null) =>
      resolveKikaseteDisplay({
        ...base,
        isOpen,
        summaryHref,
        yourReportHref: null,
        participation: guide,
      }).start;

    expect(resolve(true, null)).toEqual({
      kind: "guide",
      participation: guide,
    });
    expect(resolve(false, SUMMARY_HREF).kind).toBe("result");
    expect(resolve(false, null).kind).toBe("closed");
  });
});
