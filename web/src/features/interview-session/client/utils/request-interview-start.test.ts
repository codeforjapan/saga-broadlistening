import { describe, expect, it } from "vitest";
import { requestInterviewStart } from "./request-interview-start";

function createSteps(
  overrides: Partial<Parameters<typeof requestInterviewStart>[0]> = {}
) {
  const calls: string[] = [];
  const steps: Required<Parameters<typeof requestInterviewStart>[0]> = {
    ensureUser: async () => "user-1",
    archive: async () => ({ success: true }),
    start: async () => ({ success: true }),
    ...overrides,
  };
  const record =
    <T>(name: string, run: () => Promise<T>) =>
    () => {
      calls.push(name);
      return run();
    };
  return {
    calls,
    ensureUser: record("ensureUser", steps.ensureUser),
    archive: record("archive", steps.archive),
    start: record("start", steps.start),
  };
}

describe("requestInterviewStart", () => {
  it("匿名ユーザーを確立してからセッションを作る", async () => {
    const { calls, ensureUser, start } = createSteps();
    expect(await requestInterviewStart({ ensureUser, start })).toEqual({
      ok: true,
    });
    expect(calls).toEqual(["ensureUser", "start"]);
  });

  it("話し直すときは、前のセッションをアーカイブしてから作る", async () => {
    const { calls, ...steps } = createSteps();
    expect(await requestInterviewStart(steps)).toEqual({ ok: true });
    expect(calls).toEqual(["ensureUser", "archive", "start"]);
  });

  it("匿名ユーザーを確立できなければ、何も書き込まない", async () => {
    const { calls, ...steps } = createSteps({
      ensureUser: async () => undefined,
    });
    expect(await requestInterviewStart(steps)).toMatchObject({
      ok: false,
      error: expect.stringContaining("接続を確認できませんでした"),
      needsRefresh: false,
    });
    expect(calls).toEqual(["ensureUser"]);
  });

  it("アーカイブに失敗したら、新しいセッションを作らない", async () => {
    const { calls, ...steps } = createSteps({
      archive: async () => ({ success: false, error: "権限がありません" }),
    });
    expect(await requestInterviewStart(steps)).toEqual({
      ok: false,
      error: "権限がありません",
      needsRefresh: false,
    });
    expect(calls).toEqual(["ensureUser", "archive"]);
  });

  it("アーカイブのあとで作成を断られたら、画面の読み込み直しを求める", async () => {
    const { calls: _, ...steps } = createSteps({
      start: async () => ({ success: false, error: "募集していません" }),
    });
    expect(await requestInterviewStart(steps)).toEqual({
      ok: false,
      error: "募集していません",
      needsRefresh: true,
    });
  });

  it("通信が切れて例外になっても失敗として返し、読み込み直しは求めない", async () => {
    const { calls: _, ...steps } = createSteps({
      start: async () => {
        throw new Error("Failed to fetch");
      },
    });
    expect(await requestInterviewStart(steps)).toMatchObject({
      ok: false,
      error: expect.stringContaining("開始できませんでした"),
      needsRefresh: false,
    });
  });
});
