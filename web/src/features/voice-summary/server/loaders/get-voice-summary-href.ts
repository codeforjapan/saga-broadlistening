import "server-only";

import { getResultsInterviewConfigBySlug } from "@/features/interview-config/server/loaders/get-interview-config-by-slug";
import { getInterviewResultLink } from "@/features/interview-config/shared/utils/interview-links";
import { getPublishedVoiceSummary } from "./get-published-voice-summary";

/**
 * テーマのまとめ（/interviews/[slug]/summary）へのリンク。
 * まとめが公開されていない、またはテーマが公開されていなければ、ページは 404 になるので null。
 */
export async function getVoiceSummaryHref(
  slug: string
): Promise<string | null> {
  const theme = await getResultsInterviewConfigBySlug(slug);
  if (!theme) return null;
  const summary = await getPublishedVoiceSummary(theme.config.id);
  return getInterviewResultLink({
    slug,
    hasPublishedSummary: summary !== null,
  });
}
