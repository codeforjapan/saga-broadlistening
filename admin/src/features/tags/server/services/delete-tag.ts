import "server-only";

import {
  invalidateWebCache,
  WEB_CACHE_TAGS,
} from "@/lib/utils/cache-invalidation";
import { mapTagDbError } from "../../shared/utils/map-tag-db-error";
import { deleteTagRecord } from "../repositories/tag-repository";

/**
 * タグを削除し、web 側のキャッシュを無効化する。
 * 施策との紐づけ（policies_tags）は CASCADE で消える。
 */
export async function deleteTagWithSideEffects(
  id: string
): Promise<{ success: true } | { success: false; error: string }> {
  const result = await deleteTagRecord(id);
  if (result.error) {
    return { success: false, error: mapTagDbError(result.error, "削除") };
  }

  await invalidateWebCache([WEB_CACHE_TAGS.BILLS]);
  return { success: true };
}
