import {
  cleanupTestUser,
  createTestUser,
  type TestUser,
} from "@test-utils/utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { UserProfile } from "../../shared/types/user-profile";
import {
  findUserProfileByUserId,
  upsertUserProfile,
} from "./user-profile-repository";

const profile: UserProfile = {
  ageGroup: "20s",
  gender: "no_answer",
  area: "city",
  hasPriorSubmission: false,
};

describe("user-profile-repository 統合テスト", () => {
  let testUser: TestUser;

  beforeEach(async () => {
    testUser = await createTestUser();
  });

  afterEach(async () => {
    await cleanupTestUser(testUser.id);
  });

  it("まだ保存していなければ null を返す", async () => {
    expect(await findUserProfileByUserId(testUser.id)).toBeNull();
  });

  it("保存した属性を取得できる", async () => {
    await upsertUserProfile(testUser.id, profile);

    expect(await findUserProfileByUserId(testUser.id)).toEqual(profile);
  });

  it("2回目の保存は上書きし、未回答の項目は null に戻す", async () => {
    const next: UserProfile = {
      ageGroup: "30s",
      gender: null,
      area: null,
      hasPriorSubmission: null,
    };
    await upsertUserProfile(testUser.id, profile);
    await upsertUserProfile(testUser.id, next);

    expect(await findUserProfileByUserId(testUser.id)).toEqual(next);
  });

  it("ユーザーを削除すると属性も消える", async () => {
    await upsertUserProfile(testUser.id, profile);
    await cleanupTestUser(testUser.id);

    expect(await findUserProfileByUserId(testUser.id)).toBeNull();
  });
});
