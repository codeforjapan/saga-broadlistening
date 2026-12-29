import { describe, expect, it } from "vitest";

import {
  getPageLayout,
  isInterviewPage,
  isInterviewSection,
} from "./page-layout-utils";

describe("getPageLayout", () => {
  it("TOPは全幅で、ヘッダーを出さない", () => {
    expect(getPageLayout("/")).toEqual({
      showHeader: false,
      showDifficultySelector: false,
      chatSidebar: false,
      fullBleed: true,
      wide: false,
    });
  });

  it("施策詳細ページは右に常設チャットを置く", () => {
    expect(getPageLayout("/bills/abc-123")).toEqual({
      showHeader: true,
      showDifficultySelector: true,
      chatSidebar: true,
      fullBleed: false,
      wide: false,
    });
  });

  it.each([
    "/report/abc-123",
    "/report/abc-123/complete",
    "/interviews/wakamono-shien/summary",
    "/interviews/wakamono-shien/topics/topic-1",
    "/bills/abc-123/topics/topic-1",
  ])("%s は中央の面を広くする", (pathname) => {
    expect(getPageLayout(pathname)).toEqual({
      showHeader: true,
      showDifficultySelector: false,
      chatSidebar: false,
      fullBleed: false,
      wide: true,
    });
  });

  it.each([
    "/bills/abc-123/interview",
    "/about",
    "/bills",
    "/bills/",
    "/interviews/wakamono-shien",
    "/interviews/wakamono-shien/opinions",
  ])("%s は既定のレイアウト", (pathname) => {
    expect(getPageLayout(pathname)).toEqual({
      showHeader: true,
      showDifficultySelector: false,
      chatSidebar: false,
      fullBleed: false,
      wide: false,
    });
  });
});

describe("isInterviewPage", () => {
  it("returns true for the bill-scoped interview chat page", () => {
    expect(isInterviewPage("/bills/abc-123/interview/chat")).toBe(true);
  });

  it("returns true for the standalone theme chat page", () => {
    expect(isInterviewPage("/interviews/saga-no-mirai/chat")).toBe(true);
  });

  it("returns false for the interview LP page", () => {
    expect(isInterviewPage("/bills/abc-123/interview")).toBe(false);
  });

  it("returns false for the standalone theme LP page", () => {
    expect(isInterviewPage("/interviews/saga-no-mirai")).toBe(false);
  });

  it("returns false for the bill detail page", () => {
    expect(isInterviewPage("/bills/abc-123")).toBe(false);
  });

  it("returns false for the top page", () => {
    expect(isInterviewPage("/")).toBe(false);
  });
});

describe("isInterviewSection", () => {
  it("returns true for the bill-scoped interview LP page", () => {
    expect(isInterviewSection("/bills/abc-123/interview")).toBe(true);
  });

  it("returns true for the bill-scoped interview chat page", () => {
    expect(isInterviewSection("/bills/abc-123/interview/chat")).toBe(true);
  });

  it("returns true for the standalone theme LP page", () => {
    expect(isInterviewSection("/interviews/saga-no-mirai")).toBe(true);
  });

  it("returns true for the standalone theme chat page", () => {
    expect(isInterviewSection("/interviews/saga-no-mirai/chat")).toBe(true);
  });

  it("returns false for the theme list page itself", () => {
    expect(isInterviewSection("/interviews")).toBe(false);
  });

  it("returns false for the bill detail page", () => {
    expect(isInterviewSection("/bills/abc-123")).toBe(false);
  });

  it("returns false for the top page", () => {
    expect(isInterviewSection("/")).toBe(false);
  });

  it("returns false for an unrelated page", () => {
    expect(isInterviewSection("/about")).toBe(false);
  });
});
