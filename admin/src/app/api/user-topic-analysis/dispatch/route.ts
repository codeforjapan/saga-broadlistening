import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import {
  dispatchUserTopicAnalysis,
  type TopicAnalysisStrategy,
} from "@/features/user-topic-analysis/server/services/dispatch-user-topic-analysis";

export const maxDuration = 60;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** ユーザー向けトピック分析の手動実行入口（Admin）。version 作成 → AWS Batch ジョブ起動。 */
export async function POST(request: Request) {
  try {
    await requireAdmin();
  } catch {
    return json({ error: "Unauthorized" }, 401);
  }

  let interviewConfigId: string;
  let strategy: TopicAnalysisStrategy = "full";
  try {
    const body: unknown = await request.json();
    const obj =
      typeof body === "object" && body !== null
        ? (body as { interviewConfigId?: unknown; strategy?: unknown })
        : {};
    if (
      typeof obj.interviewConfigId !== "string" ||
      obj.interviewConfigId.trim() === ""
    ) {
      return json({ error: "interviewConfigId is required" }, 400);
    }
    interviewConfigId = obj.interviewConfigId.trim();
    if (obj.strategy !== undefined) {
      if (obj.strategy !== "full" && obj.strategy !== "incremental") {
        return json({ error: "strategy must be 'full' or 'incremental'" }, 400);
      }
      strategy = obj.strategy;
    }
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  try {
    const result = await dispatchUserTopicAnalysis({
      interviewConfigId,
      strategy,
    });
    switch (result.kind) {
      case "skipped":
        return json({
          skipped: true,
          ...(result.versionId ? { versionId: result.versionId } : {}),
          reason: "running",
        });
      case "trigger_failed":
        return json({ error: result.message }, 502);
      case "started":
        return json({ versionId: result.versionId });
    }
  } catch (error) {
    console.error("[UserTopicAnalysis] dispatch failed:", error);
    return json(
      { error: error instanceof Error ? error.message : "dispatch failed" },
      500
    );
  }
}
