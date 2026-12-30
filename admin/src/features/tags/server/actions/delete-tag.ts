"use server";

import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { getErrorMessage } from "@/lib/utils/get-error-message";
import type { DeleteTagInput } from "../../shared/types";
import { deleteTagWithSideEffects } from "../services/delete-tag";

export async function deleteTag(input: DeleteTagInput) {
  try {
    await requireAdmin();

    const result = await deleteTagWithSideEffects(input.id);
    if (!result.success) {
      return { error: result.error };
    }

    return { success: true };
  } catch (error) {
    console.error("Delete tag error:", error);
    return {
      error: getErrorMessage(error, "タグの削除中にエラーが発生しました"),
    };
  }
}
