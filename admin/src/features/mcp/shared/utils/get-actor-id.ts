/**
 * ツールハンドラの第 2 引数（RequestHandlerExtra）から、
 * verifyMcpToken が AuthInfo.extra に載せた操作者（OAuth で許可した管理者）の ID を取り出す。
 * 認証を通ったリクエストには必ずあるので、なければエラーにする。
 */
export function getActorId(extra: unknown): string {
  const actorId = (
    extra as { authInfo?: { extra?: { actorId?: unknown } } } | undefined
  )?.authInfo?.extra?.actorId;
  if (typeof actorId !== "string" || actorId.length === 0) {
    throw new Error("MCP の認証情報に操作者がありません");
  }
  return actorId;
}
