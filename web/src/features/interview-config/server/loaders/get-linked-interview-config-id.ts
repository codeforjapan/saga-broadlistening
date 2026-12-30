import "server-only";

import { cache } from "react";
import { findResultsInterviewConfigByPolicyId } from "../repositories/interview-config-repository";
import type { InterviewConfig } from "./get-interview-config";

/**
 * 施策の結果（意見・トピック分析）を見せる意見募集（interview_configs）の行を1件解決する。
 *
 * 複数あるときの選び方は findResultsInterviewConfigByPolicyId を参照。
 * IDだけでなく status も要る呼び出し（トピック分析ページの参加CTA判定など）は
 * これを使い、同じ行を二度引かないようにする。
 */
export const getResultsInterviewConfigByPolicyId = cache(
  async (policyId: string): Promise<InterviewConfig | null> => {
    const { data, error } =
      await findResultsInterviewConfigByPolicyId(policyId);

    if (error) {
      console.error("Failed to resolve interview config for policy:", error);
      return null;
    }

    return data;
  }
);

/**
 * 施策に紐づく意見募集（interview_configs）のIDを1件解決する。
 *
 * トピック分析・公開意見の集計はテーマ（interview_config）単位になったが、
 * URL とページの入口は施策IDのままのため、ここで変換する。
 * 選び方は getResultsInterviewConfigByPolicyId と同じ
 * （複数テーマ表示の UI 対応は Epic #8 のフォローアップ）。
 */
export const getLinkedInterviewConfigId = cache(
  async (policyId: string): Promise<string | null> =>
    (await getResultsInterviewConfigByPolicyId(policyId))?.id ?? null
);
