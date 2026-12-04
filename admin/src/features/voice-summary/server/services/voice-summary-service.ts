import "server-only";

import { countPublicOpinionsByInterviewConfigId } from "@mirai-gikai/shared/report-publication/count-public-reports";
import { validateVoiceSummaryMarkdown } from "@mirai-gikai/shared/voice-summary/markdown";
import {
  canGenerateVoiceSummary,
  MIN_OPINIONS_FOR_VOICE_SUMMARY,
} from "@mirai-gikai/shared/voice-summary/threshold";
import {
  invalidateWebCache,
  WEB_CACHE_TAGS,
} from "@/lib/utils/cache-invalidation";
import {
  archiveVoiceSummary,
  findVoiceSummaryById,
  insertVoiceSummary,
  publishVoiceSummary,
  updateVoiceSummaryDraft,
} from "../repositories/voice-summary-repository";

export type VoiceSummaryServiceResult =
  | { success: true; id?: string; interviewConfigId: string }
  | { success: false; error: string; validationErrors?: string[] };

const NOT_FOUND = {
  success: false,
  error: "まとめが見つかりません",
} as const;

/** 下書きを保存する（記法の検証に通らなければ保存しない） */
export async function saveVoiceSummaryDraft(input: {
  id: string;
  contentMd: string;
  actorId: string | null;
}): Promise<VoiceSummaryServiceResult> {
  const validation = validateVoiceSummaryMarkdown(input.contentMd);
  if (!validation.ok) {
    return {
      success: false,
      error: "記法のルールに合っていません",
      validationErrors: validation.errors,
    };
  }
  const summary = await findVoiceSummaryById(input.id);
  if (!summary) return NOT_FOUND;
  const updated = await updateVoiceSummaryDraft({
    id: input.id,
    contentMd: input.contentMd,
    editedBy: input.actorId,
  });
  if (!updated) {
    return {
      success: false,
      error:
        "編集できるのは下書きだけです。公開中の版は複製してから編集してください",
    };
  }
  return { success: true, interviewConfigId: summary.interview_config_id };
}

/** 版を公開する（同じテーマで公開中だった版は公開終了になる） */
export async function publishVoiceSummaryById(
  id: string
): Promise<VoiceSummaryServiceResult> {
  const summary = await findVoiceSummaryById(id);
  if (!summary) return NOT_FOUND;
  // 公開前にも記法を確かめる（保存後にルールが変わった場合や、手で入れた版への備え）
  const validation = validateVoiceSummaryMarkdown(summary.content_md);
  if (!validation.ok) {
    return {
      success: false,
      error: "記法のルールに合っていないため公開できません",
      validationErrors: validation.errors,
    };
  }
  // 下書きを作ったあとで意見が非公開になり、最低件数を割っていることがある
  const opinionCount = await countPublicOpinionsByInterviewConfigId(
    summary.interview_config_id
  );
  if (!canGenerateVoiceSummary(opinionCount)) {
    return {
      success: false,
      error: `公開された意見が${MIN_OPINIONS_FOR_VOICE_SUMMARY}件以上あるテーマで公開できます（現在${opinionCount}件）`,
    };
  }
  await publishVoiceSummary(id);
  // 公開中の版が変わったら、web の親ページ・きかせてページ・まとめページのキャッシュを落とす
  await invalidateWebCache([WEB_CACHE_TAGS.INTERVIEW_CONFIGS]);
  return { success: true, interviewConfigId: summary.interview_config_id };
}

/** 公開中の版を非公開にする */
export async function unpublishVoiceSummaryById(
  id: string
): Promise<VoiceSummaryServiceResult> {
  const summary = await findVoiceSummaryById(id);
  if (!summary) return NOT_FOUND;
  const archived = await archiveVoiceSummary(id);
  if (!archived) {
    return { success: false, error: "公開中の版ではありません" };
  }
  await invalidateWebCache([WEB_CACHE_TAGS.INTERVIEW_CONFIGS]);
  return { success: true, interviewConfigId: summary.interview_config_id };
}

/** 版を複製して下書きを作る（公開中・公開終了の版を直すとき） */
export async function duplicateVoiceSummary(
  id: string,
  actorId: string | null
): Promise<VoiceSummaryServiceResult> {
  const summary = await findVoiceSummaryById(id);
  if (!summary) return NOT_FOUND;
  const { id: newId } = await insertVoiceSummary({
    interview_config_id: summary.interview_config_id,
    topic_analysis_version_id: summary.topic_analysis_version_id,
    content_md: summary.content_md,
    status: "draft",
    source_topic_count: summary.source_topic_count,
    source_opinion_count: summary.source_opinion_count,
    source_topic_ids: summary.source_topic_ids,
    model: summary.model,
    prompt_version: summary.prompt_version,
    generated_at: summary.generated_at,
    edited_by: actorId,
    edited_at: new Date().toISOString(),
  });
  return {
    success: true,
    id: newId,
    interviewConfigId: summary.interview_config_id,
  };
}
