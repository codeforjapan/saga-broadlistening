import { randomUUID } from "node:crypto";
import {
  cleanupAll,
  cleanupTestUser,
  createTestOpinion,
  createTestSession,
  createTestUser,
  type TestUser,
} from "@test-utils/utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getOwnReportsByReportId } from "./get-own-reports-by-report-id";
import {
  cleanupPublicReportLoaderContext,
  createPublicReport,
  createPublicReportLoaderContext,
  type PublicReportLoaderContext,
} from "./public-report-loader.integration-test-utils";

const signedInAs = (userId: string | null) => async () => userId;

describe("getOwnReportsByReportId 統合テスト", () => {
  let context: PublicReportLoaderContext;
  let otherUser: TestUser;

  beforeEach(async () => {
    context = await createPublicReportLoaderContext();
    otherUser = await createTestUser(
      `test-user-other-${randomUUID()}@example.com`
    );
  });

  afterEach(async () => {
    await cleanupAll(
      cleanupPublicReportLoaderContext(context),
      cleanupTestUser(otherUser.id)
    );
  });

  async function answer(userId: string | null) {
    const session = await createTestSession(context.configId, userId);
    return createTestOpinion(session.id);
  }

  it("本人なら、どの声の URL から開いても、公開・非公開を含む自分の声をすべて返す", async () => {
    const { report: published } = await createPublicReport(context);
    const { report: hidden } = await createPublicReport(context, {
      isPublicByUser: false,
      reviewStatus: "hidden",
    });
    await answer(otherUser.id);

    const [fromPublished, fromHidden] = await Promise.all(
      [published, hidden].map((report) =>
        getOwnReportsByReportId(report.id, signedInAs(context.user.id))
      )
    );

    expect(fromPublished?.origin.policyId).toBe(context.billId);
    expect(fromPublished?.reports.map((report) => report.id)).toEqual([
      hidden.id,
      published.id,
    ]);
    expect(fromHidden).toEqual(fromPublished);
  });

  it("本人でなければ、公開中の声でも null を返す", async () => {
    const { report } = await createPublicReport(context);

    await expect(
      getOwnReportsByReportId(report.id, signedInAs(otherUser.id))
    ).resolves.toBeNull();
    await expect(
      getOwnReportsByReportId(report.id, signedInAs(null))
    ).resolves.toBeNull();
  });

  it("送った人が記録されていない声は、だれが開いても本人とみなさない", async () => {
    const report = await answer(null);

    await expect(
      getOwnReportsByReportId(report.id, signedInAs(context.user.id))
    ).resolves.toBeNull();
    await expect(
      getOwnReportsByReportId(report.id, signedInAs(null))
    ).resolves.toBeNull();
  });
});
