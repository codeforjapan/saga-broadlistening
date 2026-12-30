import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { LatestInterviewSession } from "@/features/interview-session/server/loaders/get-latest-interview-session";
import type { InterviewParticipationView } from "../../shared/types/interview-participation-view";
import { themeInterviewTarget } from "../../shared/types/interview-target";
import { KikaseteActions } from "./kikasete-actions";

// Next.jsの実際のRouter Contextへ、ナビゲーションを実行しない実装を注入する。
const router: AppRouterInstance = {
  back() {},
  forward() {},
  refresh() {},
  push() {},
  replace() {},
  prefetch() {},
};

const paused: LatestInterviewSession = {
  id: "session",
  status: "active",
  reportId: null,
};
const answered: LatestInterviewSession = {
  id: "session",
  status: "completed",
  reportId: "report-1",
};

const SAVED_NOTE = "途中まで話した内容を保存しています";

function renderActions(
  sessionInfo: LatestInterviewSession | null,
  options: {
    participation?: InterviewParticipationView;
    showSavedNote?: boolean;
  } = {}
) {
  const html = renderToStaticMarkup(
    createElement(
      AppRouterContext.Provider,
      { value: router },
      createElement(KikaseteActions, {
        target: themeInterviewTarget("youth"),
        interviewConfigId: "config",
        sessionInfo,
        participation: options.participation ?? { kind: "allowed" },
        showSavedNote: options.showSavedNote,
      })
    )
  );
  return html.replaceAll("<wbr/>", "");
}

describe("KikaseteActions", () => {
  it("未回答: チャットへのリンクではなく、対話を始めるボタンを出す", () => {
    const html = renderActions(null, { showSavedNote: true });
    expect(html).toContain("話してみる（AIと対話をはじめる）");
    expect(html).toContain("「話してみる」を押すと、このページの内容と");
    expect(html).not.toContain("/interviews/youth/chat");
    expect(html).not.toContain(SAVED_NOTE);
  });

  it("中断後: 続きへのリンクと、話し直すボタンを出す", () => {
    const html = renderActions(paused, { showSavedNote: true });
    expect(html).toContain(SAVED_NOTE);
    expect(html).toContain('href="/interviews/youth/chat"');
    expect(html).toContain("再開する（AIと対話を再開）");
    expect(html).toContain("はじめから話し直す");
    expect(html).toContain("「再開する」を押すと");
  });

  it("中断後: 2か所目には保存の案内を出さない", () => {
    expect(renderActions(paused)).not.toContain(SAVED_NOTE);
  });

  it("2回目以降: 前回の声へのリンクを出す", () => {
    const html = renderActions(answered);
    expect(html).toContain("もう一度話してみる（新しく回答する）");
    expect(html).toContain('href="/report/report-1"');
    expect(html).toContain("「もう一度話してみる」を押すと");
  });

  it.each([
    ["未回答", null],
    ["中断後", paused],
    ["2回目以降", answered],
  ])("%s: 参加条件を満たさなければ、回答方法の案内だけを出す", (_, session) => {
    const html = renderActions(session, {
      participation: { kind: "guide", themeName: "若者支援", providers: [] },
      showSavedNote: true,
    });
    expect(html).toContain("アプリから回答する方法");
    expect(html).not.toContain("話してみる");
    expect(html).not.toContain("話し直す");
    expect(html).not.toContain("/interviews/youth/chat");
  });
});
