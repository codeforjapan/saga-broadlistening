import "server-only";

import {
  invalidateWebCache,
  WEB_CACHE_TAGS,
} from "@/lib/utils/cache-invalidation";
import { deleteBillById } from "../repositories/bill-repository";

/**
 * 施策を削除し、web 側のキャッシュを無効化する。
 * 紐づく意見募集は削除されず、施策との紐づけだけが外れる。
 */
export async function deleteBillWithSideEffects(id: string): Promise<void> {
  await deleteBillById(id);
  await invalidateWebCache([
    WEB_CACHE_TAGS.BILLS,
    WEB_CACHE_TAGS.INTERVIEW_CONFIGS,
  ]);
}
