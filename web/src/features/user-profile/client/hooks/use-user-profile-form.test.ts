// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getMyUserProfile,
  saveMyUserProfile,
} from "../../server/actions/user-profile-actions";
import type { UserProfile } from "../../shared/types/user-profile";
import { useUserProfileForm } from "./use-user-profile-form";

// Server Action はブラウザから呼ぶ通信なので、境界として差し替える
vi.mock("../../server/actions/user-profile-actions", () => ({
  getMyUserProfile: vi.fn(),
  saveMyUserProfile: vi.fn(async () => ({ success: true })),
}));

const saved: UserProfile = {
  ageGroup: "20s",
  gender: "female",
  area: "saga_city",
  hasPriorSubmission: false,
};

describe("useUserProfileForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("前に保存した値を初期値にし、選び直した項目だけを保存する", async () => {
    vi.mocked(getMyUserProfile).mockResolvedValue(saved);
    const { result } = renderHook(() => useUserProfileForm());
    await waitFor(() => expect(result.current.values.ageGroup).toBe("20s"));

    act(() => result.current.setValue("gender", "no_answer"));
    expect(result.current.values).toEqual({
      ageGroup: "20s",
      gender: "no_answer",
      area: "",
      priorSubmission: "no",
    });

    await act(() => result.current.save());
    expect(saveMyUserProfile).toHaveBeenCalledWith({ gender: "no_answer" });
  });

  it("読み込み中に選んだ値を、読み込んだ値で上書きしない", async () => {
    let finishLoad = (_profile: UserProfile) => {};
    vi.mocked(getMyUserProfile).mockReturnValue(
      new Promise((resolve) => {
        finishLoad = resolve;
      })
    );
    const { result } = renderHook(() => useUserProfileForm());

    act(() => result.current.setValue("ageGroup", "30s"));
    await act(async () => finishLoad(saved));

    expect(result.current.values.ageGroup).toBe("30s");
    expect(result.current.values.gender).toBe("female");
  });

  it("読み込みに失敗しても、選んだ項目だけを保存する（前の回答を消さない）", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(getMyUserProfile).mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useUserProfileForm());
    await waitFor(() => expect(consoleError).toHaveBeenCalled());

    act(() => result.current.setValue("gender", "male"));
    await act(() => result.current.save());

    expect(saveMyUserProfile).toHaveBeenCalledWith({ gender: "male" });
    consoleError.mockRestore();
  });
});
