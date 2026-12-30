import { describe, expect, it } from "vitest";
import type { InterviewConfig } from "../types";
import { mergeInterviewConfigPatch } from "./merge-interview-config-patch";

const existing = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "既存の名前",
  slug: "existing-slug",
  status: "draft",
  description: "既存の説明",
  chat_model: "bedrock/model",
  estimated_duration: 10,
  thumbnail_url: "https://example.com/a.png",
  participation_mode: "external_identity",
  allowed_provider_keys: ["myna"],
  purpose_type: "opinion_collection",
  opinion_focus: "焦点",
  decided_matters: "決定事項",
  rating_enabled: true,
  chat_log_public: false,
} as unknown as InterviewConfig;

const linked = ["22222222-2222-4222-8222-222222222222"];

describe("mergeInterviewConfigPatch", () => {
  it("パッチが空なら既存の値と紐づけをそのまま返す", () => {
    const merged = mergeInterviewConfigPatch(existing, linked, {});
    expect(merged).toEqual({
      name: "既存の名前",
      slug: "existing-slug",
      status: "draft",
      description: "既存の説明",
      chat_model: "bedrock/model",
      estimated_duration: 10,
      thumbnail_url: "https://example.com/a.png",
      policy_ids: linked,
      participation_mode: "external_identity",
      allowed_provider_keys: ["myna"],
      purpose_type: "opinion_collection",
      opinion_focus: "焦点",
      decided_matters: "決定事項",
      rating_enabled: true,
      chat_log_public: false,
    });
  });

  it("指定した項目だけが変わる", () => {
    const merged = mergeInterviewConfigPatch(existing, linked, {
      name: "新しい名前",
      rating_enabled: false,
    });
    expect(merged.name).toBe("新しい名前");
    expect(merged.rating_enabled).toBe(false);
    expect(merged.slug).toBe("existing-slug");
    expect(merged.chat_log_public).toBe(false);
  });

  it("null を明示した項目は空になり、false も上書きとして扱う", () => {
    const merged = mergeInterviewConfigPatch(
      { ...existing, chat_log_public: true } as InterviewConfig,
      linked,
      { description: null, estimated_duration: null, chat_log_public: false }
    );
    expect(merged.description).toBeNull();
    expect(merged.estimated_duration).toBeNull();
    expect(merged.chat_log_public).toBe(false);
  });

  it("policy_ids を指定すると差し替え、空配列なら紐づけを外す", () => {
    const other = ["33333333-3333-4333-8333-333333333333"];
    expect(
      mergeInterviewConfigPatch(existing, linked, { policy_ids: other })
        .policy_ids
    ).toEqual(other);
    expect(
      mergeInterviewConfigPatch(existing, linked, { policy_ids: [] }).policy_ids
    ).toEqual([]);
  });
});
