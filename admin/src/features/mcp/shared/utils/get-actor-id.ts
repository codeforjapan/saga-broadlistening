/**
 * ツールハンドラの第 2 引数（RequestHandlerExtra）から、
 * verifyMcpToken が AuthInfo.extra に載せた操作者 ID を取り出す。
 * ADMIN_MCP_ACTOR_ID が未設定なら null。
 */
export function getActorId(extra: unknown): string | null {
  const actorId = (
    extra as { authInfo?: { extra?: { actorId?: unknown } } } | undefined
  )?.authInfo?.extra?.actorId;
  return typeof actorId === "string" && actorId.length > 0 ? actorId : null;
}
