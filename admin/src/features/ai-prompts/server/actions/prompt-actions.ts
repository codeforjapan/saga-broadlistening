"use server";

import "server-only";
import {
  isInterviewPromptKey,
  isPromptKey,
} from "@mirai-gikai/shared/prompts/catalog";
import { findPromptState } from "@mirai-gikai/shared/prompts/repository";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { routes } from "@/lib/routes";
import { previewPromptContent } from "../services/preview-prompt";
import {
  type PromptMutationResult,
  publishPromptDraft,
  savePromptDraft,
} from "../services/save-prompt";

function revalidatePromptPage(input: unknown) {
  const key =
    typeof input === "object" && input !== null && "key" in input
      ? input.key
      : undefined;
  if (typeof key !== "string" || !isPromptKey(key)) return;
  revalidatePath(
    isInterviewPromptKey(key)
      ? routes.interviewPrompts()
      : routes.publicChatPrompts()
  );
}

export async function saveAiPrompt(
  input: unknown
): Promise<PromptMutationResult> {
  const actor = await requireAdmin();
  const result = await savePromptDraft(input, actor.id);
  // 保存後の再読み込みに失敗した場合も、版は作られているので画面を更新する
  if (result.success || result.conflict) revalidatePromptPage(input);
  return result;
}

export async function refreshAiPrompt(input: unknown) {
  await requireAdmin();
  if (typeof input !== "string" || !isPromptKey(input)) {
    return {
      success: false as const,
      error: "対象のプロンプトを選択してください。",
    };
  }
  try {
    const state = await findPromptState(input);
    return {
      success: true as const,
      revision: state.prompt.revision,
      publishedVersionId: state.prompt.published_version_id,
      versions: state.versions.map((version) => ({
        id: version.id,
        version: version.version,
        content: version.content,
        changeNote: version.change_note,
        createdBy: version.created_by,
        createdAt: version.created_at,
      })),
    };
  } catch (error) {
    console.error("AI prompt refresh failed", error);
    return {
      success: false as const,
      error: "最新状態を取得できませんでした。",
    };
  }
}

export async function publishAiPrompt(
  input: unknown
): Promise<PromptMutationResult> {
  const actor = await requireAdmin();
  const result = await publishPromptDraft(input, actor.id);
  if (result.success) revalidatePromptPage(input);
  return result;
}

export async function previewAiPrompt(
  input: unknown
): Promise<
  { success: true; content: string } | { success: false; error: string }
> {
  await requireAdmin();
  return previewPromptContent(input);
}
