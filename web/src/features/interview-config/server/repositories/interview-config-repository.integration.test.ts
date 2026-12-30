import {
  adminClient,
  cleanupAll,
  cleanupTestInterviewConfig,
  cleanupTestTag,
  createTestInterviewConfig,
  createTestPolicyTag,
  createTestPolicyWithConfig,
  createTestSession,
  createTestTag,
  linkPolicyToInterviewConfig,
  type TestInterviewConfigOverrides,
} from "@test-utils/utils";
import { afterEach, describe, expect, it } from "vitest";
import { selectPrimaryThemeForPolicy } from "@/features/bills/shared/utils/policy-hierarchy";
import {
  findClosedInterviewConfigsWithPublishedSummary,
  findInterviewConfigWithPoliciesById,
  findOpenInterviewConfigByPolicyId,
  findOpenInterviewConfigs,
  findOpenInterviewConfigWithPoliciesBySlug,
  findPrimaryInterviewConfigByPolicyId,
  findResultsInterviewConfigByPolicyId,
  findResultsInterviewConfigWithPoliciesBySlug,
} from "./interview-config-repository";

/**
 * findOpenInterviewConfigs は絞り込み・埋め込み集計・ネストの並び替えを
 * すべて PostgREST 側に任せているため、実DBに繋いで検証する。
 */
describe("findOpenInterviewConfigs 統合テスト", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    await cleanupAll(...cleanups.map((cleanup) => cleanup()));
    cleanups.length = 0;
  });

  it("募集中テーマを、参加人数・紐づく施策・代表タグ付きで返す", async () => {
    const tag = await createTestTag({ label: "テスト・カテゴリ" });
    cleanups.push(() => cleanupTestTag(tag.id));

    const { policy, config, cleanup } = await createTestPolicyWithConfig({
      policy: {
        publish_status: "published",
        published_at: new Date().toISOString(),
        thumbnail_url: "https://example.com/policy.png",
      },
      config: { status: "open", estimated_duration: 5 },
    });
    cleanups.push(cleanup);
    await createTestPolicyTag(policy.id, tag.id);
    const completedAt = new Date().toISOString();
    await createTestSession(config.id, null, { completed_at: completedAt });
    await createTestSession(config.id, null, { completed_at: completedAt });
    // 途中でやめたセッションは参加人数に数えない
    await createTestSession(config.id, null, { completed_at: null });

    const configs = await findOpenInterviewConfigs();

    const found = configs.find((row) => row.id === config.id);
    expect(found).toBeDefined();
    expect(found?.estimated_duration).toBe(5);
    // 埋め込み集計は [{ count: n }] の形で返る（完了したセッションのみ）
    expect(found?.interview_sessions[0]?.count).toBe(2);

    const linkedPolicy = found?.policies_interview_configs[0]?.policies;
    expect(linkedPolicy?.publish_status).toBe("published");
    expect(linkedPolicy?.thumbnail_url).toBe("https://example.com/policy.png");
    expect(linkedPolicy?.policies_tags[0]?.tags?.label).toBe(
      "テスト・カテゴリ"
    );
  });

  it("施策に紐づかない抽象テーマ型も返す", async () => {
    const config = await createTestInterviewConfig({ status: "open" });
    cleanups.push(() => cleanupTestInterviewConfig(config.id));

    const configs = await findOpenInterviewConfigs();

    const found = configs.find((row) => row.id === config.id);
    expect(found).toBeDefined();
    expect(found?.policies_interview_configs).toEqual([]);
  });

  it("対話が1件もないテーマは参加人数0として返る", async () => {
    const { config, cleanup } = await createTestPolicyWithConfig({
      policy: {
        publish_status: "published",
        published_at: new Date().toISOString(),
      },
      config: { status: "open" },
    });
    cleanups.push(cleanup);

    const configs = await findOpenInterviewConfigs();

    const found = configs.find((row) => row.id === config.id);
    expect(found?.interview_sessions[0]?.count ?? 0).toBe(0);
  });

  it("募集中でないテーマは返さない", async () => {
    const { config, cleanup } = await createTestPolicyWithConfig({
      policy: {
        publish_status: "published",
        published_at: new Date().toISOString(),
      },
      config: { status: "closed" },
    });
    cleanups.push(cleanup);

    const configs = await findOpenInterviewConfigs();

    expect(configs.some((row) => row.id === config.id)).toBe(false);
  });

  it("非公開の施策も publish_status 付きで返し、一覧に出すかの判定は呼び出し側に委ねる", async () => {
    const { config, cleanup } = await createTestPolicyWithConfig({
      policy: { publish_status: "draft" },
      config: { status: "open" },
    });
    cleanups.push(cleanup);

    const configs = await findOpenInterviewConfigs();

    const found = configs.find((row) => row.id === config.id);
    expect(found?.policies_interview_configs[0]?.policies?.publish_status).toBe(
      "draft"
    );
  });

  it("施策に複数タグがあっても代表タグ1件だけを返す", async () => {
    const firstTag = await createTestTag({ label: "テスト・タグA" });
    cleanups.push(() => cleanupTestTag(firstTag.id));
    const secondTag = await createTestTag({ label: "テスト・タグB" });
    cleanups.push(() => cleanupTestTag(secondTag.id));

    const { policy, config, cleanup } = await createTestPolicyWithConfig({
      policy: {
        publish_status: "published",
        published_at: new Date().toISOString(),
      },
      config: { status: "open" },
    });
    cleanups.push(cleanup);
    await createTestPolicyTag(policy.id, firstTag.id);
    await createTestPolicyTag(policy.id, secondTag.id);

    const configs = await findOpenInterviewConfigs();

    const found = configs.find((row) => row.id === config.id);
    expect(
      found?.policies_interview_configs[0]?.policies?.policies_tags
    ).toHaveLength(1);
  });

  it("1施策に募集中テーマが複数あっても、どちらも返す", async () => {
    const { policy, config, cleanup } = await createTestPolicyWithConfig({
      policy: {
        publish_status: "published",
        published_at: new Date().toISOString(),
      },
      config: { status: "open" },
    });
    cleanups.push(cleanup);

    const secondConfig = await createTestInterviewConfig({ status: "open" });
    cleanups.push(() => cleanupTestInterviewConfig(secondConfig.id));
    await linkPolicyToInterviewConfig(policy.id, secondConfig.id);

    const configs = await findOpenInterviewConfigs();
    const ids = configs.map((row) => row.id);

    expect(ids).toContain(config.id);
    expect(ids).toContain(secondConfig.id);
  });
});

/**
 * 「募集終了したテーマ」はまとめのページへ送るので、まとめを公開中のテーマだけを返す。
 * 絞り込みは PostgREST の inner join に任せているため、実DBに繋いで検証する。
 */
describe("findClosedInterviewConfigsWithPublishedSummary 統合テスト", () => {
  const configIds: string[] = [];

  afterEach(async () => {
    await cleanupAll(...configIds.map((id) => cleanupTestInterviewConfig(id)));
    configIds.length = 0;
  });

  async function createThemeWithSummary(
    status: "open" | "closed",
    summaryStatus: "draft" | "published" | null
  ) {
    const config = await createTestInterviewConfig({ status });
    configIds.push(config.id);
    if (summaryStatus) {
      const { error } = await adminClient.from("theme_voice_summaries").insert({
        interview_config_id: config.id,
        content_md: "# 問い",
        status: summaryStatus,
        published_at:
          summaryStatus === "published" ? new Date().toISOString() : null,
        source_topic_count: 1,
        source_opinion_count: 1,
      });
      if (error) throw new Error(`まとめの作成失敗: ${error.message}`);
    }
    return config.id;
  }

  it("募集終了で、まとめを公開中のテーマだけを返す", async () => {
    const published = await createThemeWithSummary("closed", "published");
    const draftOnly = await createThemeWithSummary("closed", "draft");
    const withoutSummary = await createThemeWithSummary("closed", null);
    const open = await createThemeWithSummary("open", "published");

    const ids = (await findClosedInterviewConfigsWithPublishedSummary()).map(
      (row) => row.id
    );

    expect(ids).toContain(published);
    expect(ids).not.toContain(draftOnly);
    expect(ids).not.toContain(withoutSummary);
    expect(ids).not.toContain(open);
  });
});

describe("findOpenInterviewConfigWithPoliciesBySlug 統合テスト", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    await cleanupAll(...cleanups.map((cleanup) => cleanup()));
    cleanups.length = 0;
  });

  it("slug から募集中テーマを紐づく施策つきで引ける", async () => {
    const { policy, config, cleanup } = await createTestPolicyWithConfig({
      policy: {
        publish_status: "published",
        published_at: new Date().toISOString(),
      },
      config: { status: "open" },
    });
    cleanups.push(cleanup);

    const { data } = await findOpenInterviewConfigWithPoliciesBySlug(
      config.slug
    );

    expect(data?.id).toBe(config.id);
    expect(data?.policies_interview_configs[0]?.policies?.id).toBe(policy.id);
  });

  it("募集中でないテーマは slug でも引けない", async () => {
    const config = await createTestInterviewConfig({ status: "draft" });
    cleanups.push(() => cleanupTestInterviewConfig(config.id));

    const { data } = await findOpenInterviewConfigWithPoliciesBySlug(
      config.slug
    );

    expect(data).toBeNull();
  });
});

describe("施策から意見募集を1件に決める関数の統合テスト", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    await cleanupAll(...cleanups.map((cleanup) => cleanup()));
    cleanups.length = 0;
  });

  /** 渡した順にテーマを作ってつないだ施策を作る（created_at を省くと、あとのテーマほど新しい） */
  async function createPolicyWithThemes(
    first: TestInterviewConfigOverrides,
    ...rest: TestInterviewConfigOverrides[]
  ) {
    const { policy, config, cleanup } = await createTestPolicyWithConfig({
      config: first,
    });
    cleanups.push(cleanup);
    const themes = [config];
    for (const overrides of rest) {
      const theme = await createTestInterviewConfig(overrides);
      cleanups.push(() => cleanupTestInterviewConfig(theme.id));
      await linkPolicyToInterviewConfig(policy.id, theme.id);
      themes.push(theme);
    }
    return { policyId: policy.id, themes };
  }

  it("結果用: 下書きのテーマしかない施策では null を返す", async () => {
    const { policyId } = await createPolicyWithThemes({ status: "draft" });

    const { data, error } =
      await findResultsInterviewConfigByPolicyId(policyId);

    expect(error).toBeNull();
    expect(data).toBeNull();
  });

  it("結果用: 下書きのほうが新しくても、終了したテーマを返す", async () => {
    const { policyId, themes } = await createPolicyWithThemes(
      { status: "closed" },
      { status: "draft" }
    );

    const { data } = await findResultsInterviewConfigByPolicyId(policyId);

    expect(data?.id).toBe(themes[0]?.id);
  });

  it("結果用: 終了したテーマのほうが新しくても、募集中のテーマを返す", async () => {
    const { policyId, themes } = await createPolicyWithThemes(
      { status: "open" },
      { status: "closed" }
    );

    const { data } = await findResultsInterviewConfigByPolicyId(policyId);

    expect(data?.id).toBe(themes[0]?.id);
  });

  it("プレビュー用: 下書きも返す", async () => {
    const { policyId, themes } = await createPolicyWithThemes(
      { status: "closed" },
      { status: "draft" }
    );

    const { data } = await findPrimaryInterviewConfigByPolicyId(policyId);

    expect(data?.id).toBe(themes[1]?.id);
  });

  it.each([
    "open",
    "closed",
  ] as const)("%s のテーマが複数あるときは、つないだ順によらず、TOP と同じく作成日時の新しいテーマを返す", async (status) => {
    // 新しいテーマを先に、古いテーマをあとからつなぐ
    const { policyId, themes } = await createPolicyWithThemes(
      { status, created_at: "2026-02-01T00:00:00Z" },
      { status, created_at: "2026-01-01T00:00:00Z" }
    );
    const newerId = themes[0]?.id;

    const [open, results, primary] = await Promise.all([
      findOpenInterviewConfigByPolicyId(policyId),
      findResultsInterviewConfigByPolicyId(policyId),
      findPrimaryInterviewConfigByPolicyId(policyId),
    ]);

    expect(selectPrimaryThemeForPolicy(themes)?.id).toBe(newerId);
    expect(results.data?.id).toBe(newerId);
    expect(primary.data?.id).toBe(newerId);
    expect(open.data?.id).toBe(status === "open" ? newerId : undefined);
  });
});

describe("findResultsInterviewConfigWithPoliciesBySlug 統合テスト", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    await cleanupAll(...cleanups.map((cleanup) => cleanup()));
    cleanups.length = 0;
  });

  it("募集が終わったテーマも引ける（結果は募集終了後も見せる）", async () => {
    const config = await createTestInterviewConfig({ status: "closed" });
    cleanups.push(() => cleanupTestInterviewConfig(config.id));

    const { data } = await findResultsInterviewConfigWithPoliciesBySlug(
      config.slug
    );

    expect(data?.id).toBe(config.id);
    expect(data?.status).toBe("closed");
  });

  it("下書きのテーマは引けない（結果ページも表に出さない）", async () => {
    const config = await createTestInterviewConfig({ status: "draft" });
    cleanups.push(() => cleanupTestInterviewConfig(config.id));

    const { data } = await findResultsInterviewConfigWithPoliciesBySlug(
      config.slug
    );

    expect(data).toBeNull();
  });

  it("紐づく施策の公開状態を返す（公開判定は呼び出し側が行う）", async () => {
    const { policy, config, cleanup } = await createTestPolicyWithConfig({
      policy: { publish_status: "draft" },
      config: { status: "closed" },
    });
    cleanups.push(cleanup);

    const { data } = await findResultsInterviewConfigWithPoliciesBySlug(
      config.slug
    );

    const linkedPolicy = data?.policies_interview_configs[0]?.policies;
    expect(linkedPolicy?.id).toBe(policy.id);
    expect(linkedPolicy?.publish_status).toBe("draft");
  });
});

describe("findInterviewConfigWithPoliciesById 統合テスト", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    await cleanupAll(...cleanups.map((cleanup) => cleanup()));
    cleanups.length = 0;
  });

  it("募集中でないテーマも引ける（公開判定は呼び出し側が行う）", async () => {
    const config = await createTestInterviewConfig({ status: "draft" });
    cleanups.push(() => cleanupTestInterviewConfig(config.id));

    const { data } = await findInterviewConfigWithPoliciesById(config.id);

    expect(data?.id).toBe(config.id);
    expect(data?.status).toBe("draft");
  });

  it("未公開施策も publish_status 付きで返す（プレビュー経路が施策を辿れるように）", async () => {
    const { policy, config, cleanup } = await createTestPolicyWithConfig({
      policy: { publish_status: "draft" },
      config: { status: "draft" },
    });
    cleanups.push(cleanup);

    const { data } = await findInterviewConfigWithPoliciesById(config.id);

    const linkedPolicy = data?.policies_interview_configs[0]?.policies;
    expect(linkedPolicy?.id).toBe(policy.id);
    expect(linkedPolicy?.publish_status).toBe("draft");
  });
});
