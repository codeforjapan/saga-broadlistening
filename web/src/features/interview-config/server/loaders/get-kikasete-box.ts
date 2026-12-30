import "server-only";

import { getLatestUserReportId } from "@/features/interview-report/server/loaders/get-latest-user-report-id";
import { routes } from "@/lib/routes";
import type { InterviewParticipationView } from "../../shared/types/interview-participation-view";
import { themeInterviewTarget } from "../../shared/types/interview-target";
import {
  getInterviewResultLink,
  getInterviewStartLink,
} from "../../shared/utils/interview-links";
import {
  isInterviewVisible,
  toLinkedPolicies,
} from "../../shared/utils/interview-visibility";
import type { KikaseteInterview } from "../../shared/utils/kikasete-interview";
import { toKikaseteInterview } from "../../shared/utils/kikasete-interview";
import {
  type KikaseteDisplay,
  resolveKikaseteDisplay,
} from "../../shared/utils/kikasete-start";
import { findKikaseteThemeById } from "../repositories/interview-config-repository";
import { getInterviewParticipationView } from "./get-interview-participation-view";

/** KikaseteBox にそのまま渡せる形 */
export type KikaseteBoxData = Omit<
  KikaseteInterview,
  "id" | "participationRule" | "isOpen" | "slug" | "hasPublishedSummary"
> &
  KikaseteDisplay;

/**
 * きかせてボックスのボタンとリンクの出し方を、利用者ごとの参加判定と回答の有無を含めて決める。
 * どちらもリクエストごとに調べるので、共有キャッシュの外で呼ぶ。
 */
export async function getKikaseteBox(
  interview: KikaseteInterview,
  isPreview = false
): Promise<{
  box: KikaseteBoxData;
  participation: InterviewParticipationView;
}> {
  const {
    id,
    slug,
    isOpen,
    hasPublishedSummary,
    participationRule,
    ...content
  } = interview;
  const [participation, reportId] = await Promise.all([
    getInterviewParticipationView(participationRule, isPreview),
    getLatestUserReportId(id),
  ]);
  return {
    box: {
      ...content,
      ...resolveKikaseteDisplay({
        isOpen,
        startHref: getInterviewStartLink(themeInterviewTarget(slug)),
        summaryHref: getInterviewResultLink({ slug, hasPublishedSummary }),
        yourReportHref: reportId ? routes.publicReport(reportId) : null,
        participation,
      }),
    },
    // チャットの提案バナーなど、ボックスの外で参加判定を使う呼び出し元のために返す
    participation,
  };
}

/**
 * テーマ（意見募集）1件のきかせてボックス。回答一覧のページ下部で使う。
 * 募集中でない・公開されていないテーマでは参加導線を出さないので null。
 * 回答歴がある利用者にも、新たに回答する導線は出さない（#247）。
 */
export async function getKikaseteBoxByConfigId(
  configId: string
): Promise<KikaseteBoxData | null> {
  const theme = await findKikaseteThemeById(configId);
  // 公開中の施策につながらないテーマはチャット・LP が公開されないので、導線も出さない
  if (
    !theme ||
    !isInterviewVisible(toLinkedPolicies(theme.policies_interview_configs))
  ) {
    return null;
  }
  const interview = toKikaseteInterview(theme);
  if (!interview.isOpen || (await getLatestUserReportId(configId))) return null;
  return (await getKikaseteBox(interview)).box;
}
