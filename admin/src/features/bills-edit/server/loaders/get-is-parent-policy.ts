import "server-only";

import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { countChildPolicies } from "../repositories/bill-edit-repository";

/**
 * 子施策を持つ施策（親施策）かどうか。
 * 子施策の公開前に文面を用意できるよう、下書きの子施策も数える。
 */
export async function getIsParentPolicy(billId: string): Promise<boolean> {
  await requireAdmin();

  return (await countChildPolicies(billId)) > 0;
}
