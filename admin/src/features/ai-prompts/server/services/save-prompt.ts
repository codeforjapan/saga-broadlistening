import "server-only";
import { isPromptKey } from "@mirai-gikai/shared/prompts/catalog";
import {
  createPromptVersion,
  findPromptState,
  publishPromptVersion,
} from "@mirai-gikai/shared/prompts/repository";
import { validatePromptTemplate } from "@mirai-gikai/shared/prompts/template";
import {
  inputError,
  publishPromptSchema,
  savePromptSchema,
} from "../../shared/utils/prompt-input";
import { savedPromptResult } from "../../shared/utils/save-result";

export type PromptMutationResult =
  | {
      success: true;
      revision: number;
      version?: {
        id: string;
        version: number;
        content: string;
        changeNote: string;
        createdBy: string | null;
        createdAt: string;
      };
    }
  | { success: false; error: string; conflict?: boolean };

function mutationError(error: unknown): PromptMutationResult {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "40001"
  ) {
    return {
      success: false,
      error:
        "他の管理者が更新しました。入力内容を保持したまま最新状態を取得してください。",
      conflict: true,
    };
  }
  console.error("AI prompt mutation failed", error);
  return {
    success: false,
    error: "操作を完了できませんでした。時間をおいて再試行してください。",
  };
}

/** プロンプトの下書き版を保存する。公開版は変わらない。認可は呼び出し側で行う */
export async function savePromptDraft(
  input: unknown,
  actorId: string
): Promise<PromptMutationResult> {
  const parsed = savePromptSchema.safeParse(input);
  if (!parsed.success || !isPromptKey(parsed.data.key))
    return {
      success: false,
      error: !parsed.success
        ? inputError(parsed.error)
        : "対象のプロンプトを選択してください。",
    };
  try {
    const versionId = await createPromptVersion({
      ...parsed.data,
      actorId,
    });
    let state: Awaited<ReturnType<typeof findPromptState>>;
    try {
      state = await findPromptState(parsed.data.key);
    } catch (error) {
      console.error("Saved AI prompt could not be reloaded", error);
      return {
        success: false,
        error:
          "下書きは保存されましたが、履歴を取得できませんでした。最新状態を取得してください。",
        conflict: true,
      };
    }
    const result = savedPromptResult({
      expectedRevision: parsed.data.expectedRevision,
      savedVersionId: versionId,
      state,
    });
    if (!result)
      return {
        success: false,
        error:
          "下書きは保存されましたが、履歴に反映されていません。最新状態を取得してください。",
        conflict: true,
      };
    return result;
  } catch (error) {
    return mutationError(error);
  }
}

/** 指定した版を公開版にする。認可は呼び出し側で行う */
export async function publishPromptDraft(
  input: unknown,
  actorId: string
): Promise<PromptMutationResult> {
  const parsed = publishPromptSchema.safeParse(input);
  if (!parsed.success || !isPromptKey(parsed.data.key))
    return {
      success: false,
      error: !parsed.success
        ? inputError(parsed.error)
        : "対象のプロンプトを選択してください。",
    };
  try {
    const state = await findPromptState(parsed.data.key);
    const version = state.versions.find(
      (item) => item.id === parsed.data.versionId
    );
    if (!version)
      return { success: false, error: "指定した版が見つかりません。" };
    const templateErrors = validatePromptTemplate(
      parsed.data.key,
      version.content
    );
    if (templateErrors.length)
      return { success: false, error: templateErrors[0] };
    await publishPromptVersion({ ...parsed.data, actorId });
    return { success: true, revision: parsed.data.expectedRevision + 1 };
  } catch (error) {
    return mutationError(error);
  }
}
