"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { routes } from "@/lib/routes";
import { applyPublicChatSettings } from "../services/apply-public-chat-settings";

export async function updatePublicChatSettings(
  input: unknown
): Promise<{ success: true } | { success: false; error: string }> {
  await requireAdmin();
  const result = await applyPublicChatSettings(input);
  if (result.success) revalidatePath(routes.publicChatSettings());
  return result;
}
