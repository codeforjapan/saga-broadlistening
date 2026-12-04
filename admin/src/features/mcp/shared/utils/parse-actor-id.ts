import { z } from "zod";

const actorIdSchema = z.string().uuid();

/**
 * ADMIN_MCP_ACTOR_ID の値を MCP 操作の記録に使う管理者 ID に変換する。
 * 未設定・空文字・UUID でない値は null（操作者なし）として扱う。
 */
export function parseActorId(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  return actorIdSchema.safeParse(trimmed).success ? trimmed : null;
}
