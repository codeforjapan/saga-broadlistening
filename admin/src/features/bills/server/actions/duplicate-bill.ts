"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { duplicateBillRecord } from "../services/duplicate-bill";

/**
 * 施策を複製する
 * 元の施策とそのコンテンツを複製し、新しい施策として作成する
 */
export async function duplicateBill(billId: string) {
  await requireAdmin();

  const result = await duplicateBillRecord(billId);
  if (result.success) {
    revalidatePath("/bills");
  }
  return result;
}
