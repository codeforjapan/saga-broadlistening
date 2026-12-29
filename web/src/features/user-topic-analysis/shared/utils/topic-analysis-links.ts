import { shouldDisplayPublicReports } from "@mirai-gikai/shared/report-publication/auto-publish";
import type { InterviewTarget } from "@/features/interview-config/shared/types/interview-target";
import { routes } from "@/lib/routes";

/**
 * トピック分析の閲覧ページへのリンクを、意見募集の起点から組み立てる。
 *
 * 施策に紐づく意見募集は施策配下（/bills/[id]/…）、施策を持たない抽象テーマ型は
 * テーマ配下（/interviews/[slug]/…）に同じ画面を出す。
 * 参加導線（interview-links.ts）と同じく、分岐の判断はここに一本化する。
 */

/** トピック詳細ページへのリンクを取得する。 */
export function getTopicDetailLink(
  target: InterviewTarget,
  topicId: string
): string {
  if (target.kind === "theme") {
    return routes.interviewThemeTopicDetail(target.slug, topicId);
  }
  return routes.billTopicDetail(target.policyId, topicId);
}

/** AIインタビュー回答一覧ページへのリンクを取得する。 */
export function getOpinionsLink(target: InterviewTarget): string {
  if (target.kind === "theme") {
    return routes.interviewThemeOpinions(target.slug);
  }
  return routes.billOpinions(target.policyId);
}

/**
 * 施策ページに出す意見の件数のリンク先を取得する。
 *
 * まとめが公開されていればまとめへ、なければ回答一覧へ送る。
 * 回答一覧は公開意見が k-匿名性しきい値に満たないと空になるので、そのときは null。
 */
export function getOpinionCountLink({
  target,
  summaryHref,
  publicOpinionCount,
}: {
  target: InterviewTarget;
  summaryHref: string | null;
  publicOpinionCount: number;
}): string | null {
  if (summaryHref) return summaryHref;
  return shouldDisplayPublicReports(publicOpinionCount)
    ? getOpinionsLink(target)
    : null;
}
