import { randomUUID } from "node:crypto";
import { MIN_PUBLIC_OPINIONS_FOR_DISPLAY } from "@mirai-gikai/shared/report-publication/auto-publish";
import { adminClient } from "@test-utils/utils";
import { afterEach, describe, expect, it } from "vitest";
import {
  getInitialPublicReportsByBillId,
  getPublicReportsByBillIdPaginated,
  PAGE_SIZE,
} from "./get-all-public-reports-by-bill-id";
import { getOwnReportById } from "./get-own-report-by-id";
import { getPublicReportById } from "./get-public-report-by-id";
import { getPublicReportsByBillId } from "./get-public-reports-by-bill-id";
import { getReportOgData } from "./get-report-og-data";
import { getReportWithMessages } from "./get-report-with-messages";
import {
  cleanupPublicReportLoaderContext,
  createPublicReport,
  createPublicReportLoaderContext,
  createPublicReports,
  type PublicReportLoaderContext,
} from "./public-report-loader.integration-test-utils";

async function setThemeStatus(configId: string, status: "draft" | "closed") {
  await adminClient
    .from("interview_configs")
    .update({ status })
    .eq("id", configId)
    .throwOnError();
}

describe("公開レポート loader 統合テスト", () => {
  let context: PublicReportLoaderContext | null = null;

  afterEach(async () => {
    await cleanupPublicReportLoaderContext(context);
    context = null;
  });

  it("公開済み件数が表示閾値未満なら施策詳細用レポートを返さない", async () => {
    context = await createPublicReportLoaderContext();
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY - 1);

    await expect(getPublicReportsByBillId(context.billId)).resolves.toEqual({
      reports: [],
      totalCount: 0,
    });
  });

  it("公開済み件数が表示閾値以上なら施策詳細用に最大3件と総件数を返す", async () => {
    context = await createPublicReportLoaderContext();
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY);

    const result = await getPublicReportsByBillId(context.billId);

    expect(result.totalCount).toBe(MIN_PUBLIC_OPINIONS_FOR_DISPLAY);
    expect(result.reports).toHaveLength(3);
  });

  it("初期ページは公開済み件数が表示閾値未満なら空を返す", async () => {
    context = await createPublicReportLoaderContext();
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY - 1);

    await expect(
      getInitialPublicReportsByBillId(context.billId)
    ).resolves.toEqual({
      reports: [],
      totalCount: 0,
      hasMore: false,
    });
  });

  it("初期ページは総件数と新着順のレポートを返す", async () => {
    context = await createPublicReportLoaderContext();
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY);

    const result = await getInitialPublicReportsByBillId(
      context.billId,
      "newest"
    );

    expect(result.totalCount).toBe(MIN_PUBLIC_OPINIONS_FOR_DISPLAY);
    expect(result.reports).toHaveLength(MIN_PUBLIC_OPINIONS_FOR_DISPLAY);
    expect(result.hasMore).toBe(false);
  });

  it("ページネーション loader は次ページを表示件数ゲート後に返す", async () => {
    context = await createPublicReportLoaderContext();
    await createPublicReports(context, PAGE_SIZE + 1);

    const result = await getPublicReportsByBillIdPaginated(
      context.billId,
      PAGE_SIZE,
      "newest"
    );

    expect(result.reports).toHaveLength(1);
    expect(result.hasMore).toBe(false);
  });

  it("公開直リンク loader は公開済み件数が表示閾値未満なら null を返す", async () => {
    context = await createPublicReportLoaderContext();
    const target = await createPublicReport(context);
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY - 2);

    await expect(getPublicReportById(target.report.id)).resolves.toBeNull();
  });

  it.each([
    "pending_review",
    "hidden",
  ] as const)("公開済み件数が足りていても、%s の意見は返さない", async (reviewStatus) => {
    context = await createPublicReportLoaderContext();
    const target = await createPublicReport(context, { reviewStatus });
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY);

    await expect(getPublicReportById(target.report.id)).resolves.toBeNull();
    await expect(getReportOgData(target.report.id)).resolves.toBeNull();
  });

  it("下書きに戻したテーマの意見は、本人にだけ返す", async () => {
    context = await createPublicReportLoaderContext();
    const { user, configId } = context;
    const target = await createPublicReport(context);
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY);
    await setThemeStatus(configId, "draft");

    await expect(getPublicReportById(target.report.id)).resolves.toBeNull();
    await expect(getReportOgData(target.report.id)).resolves.toBeNull();
    const own = await getOwnReportById(target.report.id, async () => user.id);
    expect(own?.id).toBe(target.report.id);
  });

  it("募集が終わったテーマの意見は、終わったあとも返す", async () => {
    context = await createPublicReportLoaderContext();
    const target = await createPublicReport(context);
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY);
    await setThemeStatus(context.configId, "closed");

    const report = await getPublicReportById(target.report.id);
    expect(report?.id).toBe(target.report.id);
    await expect(getReportOgData(target.report.id)).resolves.not.toBeNull();
  });

  it("公開条件を満たさないレポートIDでは loader が null を返す（404扱い）", async () => {
    // 公開設定が削除された場合など、公開条件を満たすレポートが存在しないケース。
    // repository が PGRST116 で null を返し、各 loader はそれを null として扱う。
    const missingReportId = randomUUID();

    await expect(getPublicReportById(missingReportId)).resolves.toBeNull();
    await expect(getReportOgData(missingReportId)).resolves.toBeNull();
  });

  it("公開直リンク loader は表示可能なレポートと施策名を返す", async () => {
    context = await createPublicReportLoaderContext("統合テスト施策");
    const target = await createPublicReport(context);
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY - 1);

    const result = await getPublicReportById(target.report.id);

    expect(result?.origin.policyId).toBe(context.billId);
    expect(result?.bill?.name).toBeTruthy();
    expect(result?.final_text).toBe(target.report.final_text);
  });

  it("会話ログを公開しないテーマ（既定）では、公開直リンク loader が会話ログを返さない", async () => {
    context = await createPublicReportLoaderContext();
    const target = await createPublicReport(context, {
      messages: [
        { role: "user", content: "abc" },
        { role: "assistant", content: "ignored" },
      ],
    });
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY - 1);

    const result = await getPublicReportById(target.report.id);

    expect(result?.messages).toEqual([]);
  });

  it("会話ログを公開するテーマでは、公開直リンク loader が会話ログを返す", async () => {
    context = await createPublicReportLoaderContext();
    await adminClient
      .from("interview_configs")
      .update({ chat_log_public: true })
      .eq("id", context.configId)
      .throwOnError();
    const target = await createPublicReport(context, {
      messages: [
        { role: "user", content: "abc" },
        { role: "assistant", content: "ignored" },
      ],
    });
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY - 1);

    const result = await getPublicReportById(target.report.id);

    expect(result?.messages).toHaveLength(2);
  });

  it("OGP loader は公開済み件数ゲートを満たす場合だけデータを返す", async () => {
    context = await createPublicReportLoaderContext("OGP 施策");
    const target = await createPublicReport(context, { summary: "OGP 要約" });
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY - 2);

    await expect(getReportOgData(target.report.id)).resolves.toBeNull();

    await createPublicReports(context, 1);

    await expect(getReportOgData(target.report.id)).resolves.toEqual({
      summary: "OGP 要約-1",
      billName: "OGP 施策",
    });
  });

  it("紐づく施策が未公開なら、施策なし（テーマ起点）として返す", async () => {
    context = await createPublicReportLoaderContext("未公開施策", {
      publishPolicy: false,
    });
    const target = await createPublicReport(context, { summary: "未公開要約" });
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY - 1);

    const result = await getPublicReportById(target.report.id);

    // 未公開施策へのリンクは 404 になるため、テーマ側にフォールバックさせる
    expect(result?.origin.policyId).toBeNull();
    expect(result?.bill).toBeNull();
    expect(result?.origin.theme.slug).toBeTruthy();
  });

  it("チャットログ loader は非所有者に公開済み件数ゲートを適用する", async () => {
    context = await createPublicReportLoaderContext("チャットログ施策");
    const target = await createPublicReport(context, {
      messages: [{ role: "user", content: "hello" }],
    });
    await createPublicReports(context, MIN_PUBLIC_OPINIONS_FOR_DISPLAY - 2);

    await expect(getReportWithMessages(target.report.id)).resolves.toBeNull();

    await createPublicReports(context, 1);

    const result = await getReportWithMessages(target.report.id);

    expect(result?.report.origin.policyId).toBe(context.billId);
    expect(result?.messages).toHaveLength(1);
    expect(result?.bill?.bill_content).toEqual({ title: "チャットログ施策" });
  });
});
