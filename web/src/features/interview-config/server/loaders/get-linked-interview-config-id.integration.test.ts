import { createTestPolicyWithConfig } from "@test-utils/utils";
import { afterEach, describe, expect, it } from "vitest";
import { getLinkedInterviewConfigId } from "./get-linked-interview-config-id";

/**
 * 公開する意見一覧・トピック分析は、施策からテーマを引くときに必ずここを通る。
 * 選び方の詳細は interview-config-repository.integration.test.ts で確かめる。
 */
describe("getLinkedInterviewConfigId 統合テスト", () => {
  let cleanup: () => Promise<void>;

  afterEach(async () => {
    await cleanup();
  });

  it("下書きのテーマしかない施策では null を返す", async () => {
    const created = await createTestPolicyWithConfig({
      config: { status: "draft" },
    });
    cleanup = created.cleanup;

    expect(await getLinkedInterviewConfigId(created.policy.id)).toBeNull();
  });

  it("終了したテーマの ID を返す", async () => {
    const created = await createTestPolicyWithConfig({
      config: { status: "closed" },
    });
    cleanup = created.cleanup;

    expect(await getLinkedInterviewConfigId(created.policy.id)).toBe(
      created.config.id
    );
  });
});
