import {
  adminClient,
  cleanupAll,
  cleanupTestInterviewConfig,
  createTestInterviewConfig,
  createTestPublicOpinions,
} from "@test-utils/utils";
import { afterEach, describe, expect, it } from "vitest";
import { closeInterviewConfigWithReports } from "./close-interview-config";

/**
 * 管理画面・MCP の「削除」（#362）。公開中の意見とみんなの声 まとめを
 * どちらも公開から外してから、テーマを終了にする。
 */
describe("closeInterviewConfigWithReports 統合テスト", () => {
  const configIds: string[] = [];

  afterEach(async () => {
    await cleanupAll(...configIds.map((id) => cleanupTestInterviewConfig(id)));
    configIds.length = 0;
  });

  /** 公開中の意見1件と、指定した状態のまとめを持つ募集中のテーマを作る */
  async function createTheme(
    summaryStatuses: Array<"draft" | "published" | "archived">
  ) {
    const config = await createTestInterviewConfig({ status: "open" });
    configIds.push(config.id);
    await createTestPublicOpinions({
      interviewConfigId: config.id,
      userId: null,
      count: 1,
    });
    if (summaryStatuses.length > 0) {
      const { error } = await adminClient.from("theme_voice_summaries").insert(
        summaryStatuses.map((status) => ({
          interview_config_id: config.id,
          content_md: `# ${status} だった版`,
          status,
          published_at: status === "draft" ? null : new Date().toISOString(),
          source_topic_count: 1,
          source_opinion_count: 1,
        }))
      );
      if (error) throw new Error(`まとめの作成失敗: ${error.message}`);
    }
    return config.id;
  }

  async function readTheme(configId: string) {
    const { data, error } = await adminClient
      .from("interview_configs")
      .select(
        "status, theme_voice_summaries(content_md, status), interview_sessions(opinions(review_status))"
      )
      .eq("id", configId)
      .single();
    if (error) throw new Error(`テーマの取得失敗: ${error.message}`);
    return {
      status: data.status,
      summaries: Object.fromEntries(
        data.theme_voice_summaries.map((row) => [row.content_md, row.status])
      ),
      opinions: data.interview_sessions.map(
        (session) => session.opinions?.review_status
      ),
    };
  }

  it("公開中の意見とまとめを非公開にして、テーマを終了にする", async () => {
    const configId = await createTheme(["draft", "published", "archived"]);

    await closeInterviewConfigWithReports(configId);

    expect(await readTheme(configId)).toEqual({
      status: "closed",
      summaries: {
        "# draft だった版": "draft",
        "# published だった版": "archived",
        "# archived だった版": "archived",
      },
      opinions: ["hidden"],
    });
  });

  it("まとめがないテーマも終了にできる", async () => {
    const configId = await createTheme([]);

    await closeInterviewConfigWithReports(configId);

    expect(await readTheme(configId)).toEqual({
      status: "closed",
      summaries: {},
      opinions: ["hidden"],
    });
  });

  it("ほかのテーマの意見とまとめは変えない", async () => {
    const configId = await createTheme(["published"]);
    const otherId = await createTheme(["published"]);

    await closeInterviewConfigWithReports(configId);

    expect(await readTheme(otherId)).toEqual({
      status: "open",
      summaries: { "# published だった版": "published" },
      opinions: ["published"],
    });
  });
});
