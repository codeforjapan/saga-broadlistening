import "server-only";
import {
  AI_PROMPT_CATALOG,
  isInterviewPromptKey,
  isPromptKey,
  type PromptGroup,
  type PromptKey,
} from "@mirai-gikai/shared/prompts/catalog";
import { findPromptState } from "@mirai-gikai/shared/prompts/repository";
import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { listInterviewPreviewOptions } from "../repositories/interview-preview-repository";
import { listPublishedPreviewBillOptions } from "../repositories/preview-repository";

export async function loadPromptEditor(group: PromptGroup) {
  await requireAdmin();
  return loadPromptEditorData(group);
}

/** 認可なしで編集画面のデータを読む。呼び出し側で認可すること */
export async function loadPromptEditorData(group: PromptGroup) {
  const keys = listPromptKeys().filter((key) => promptGroupOf(key) === group);
  const [prompts, bills, interviewConfigs] = await Promise.all([
    Promise.all(keys.map(loadPromptState)),
    group === "public-chat"
      ? listPublishedPreviewBillOptions()
      : Promise.resolve([]),
    group === "interview" ? listInterviewPreviewOptions() : Promise.resolve([]),
  ]);
  return { prompts, group, bills, interviewConfigs };
}

export function listPromptKeys(): PromptKey[] {
  return Object.keys(AI_PROMPT_CATALOG).filter(isPromptKey);
}

export function promptGroupOf(key: PromptKey): PromptGroup {
  return isInterviewPromptKey(key) ? "interview" : "public-chat";
}

/** 認可なしで 1 つのプロンプトの状態（版の履歴を含む）を読む。呼び出し側で認可すること */
export async function loadPromptState(key: PromptKey) {
  const state = await findPromptState(key);
  return {
    key,
    name: AI_PROMPT_CATALOG[key].name,
    requiredVariables: AI_PROMPT_CATALOG[key].requiredVariables,
    defaultContent: AI_PROMPT_CATALOG[key].defaultContent,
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
}
