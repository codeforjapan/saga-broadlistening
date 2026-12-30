import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { runBatchModerationScoringChunk } from "@/features/interview-reports/server/services/batch-moderation-scoring";
import { moderationChunkSchema } from "@/features/interview-reports/shared/schemas/moderation-chunk";

export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    await requireAdmin();
  } catch {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const body = await request.json();
    const parsed = moderationChunkSchema.safeParse(body.reportIds);

    if (!parsed.success) {
      return new Response(
        JSON.stringify({
          error: parsed.error.issues[0]?.message ?? "Invalid reportIds",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const result = await runBatchModerationScoringChunk(parsed.data);

    return new Response(JSON.stringify({ success: true, ...result }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[BatchModeration] API error:", error);
    return new Response(
      JSON.stringify({
        error:
          error instanceof Error
            ? error.message
            : "モデレーション一括評価に失敗しました",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
