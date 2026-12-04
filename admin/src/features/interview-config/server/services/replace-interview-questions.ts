import "server-only";

import {
  invalidateWebCache,
  WEB_CACHE_TAGS,
} from "@/lib/utils/cache-invalidation";
import {
  type InterviewQuestionsInput,
  interviewQuestionsInputSchema,
} from "../../shared/types";
import { prepareQuestionsForInsert } from "../../shared/utils/prepare-questions-for-insert";
import {
  createInterviewQuestions,
  deleteInterviewQuestionsByConfigId,
} from "../repositories/interview-config-repository";

/**
 * 意見募集の質問を、渡した一覧で全件置き換える。認証は呼び出し側が済ませる。
 * 検証エラー・DBエラーは throw する。
 */
export async function replaceInterviewQuestions(
  interviewConfigId: string,
  questions: InterviewQuestionsInput
): Promise<void> {
  const validatedQuestions = interviewQuestionsInputSchema.parse(questions);

  // 既存の質問を全て削除
  await deleteInterviewQuestionsByConfigId(interviewConfigId);

  // 新しい質問を一括挿入（question_orderは自動採番）。空ならここでは何も入れない
  if (validatedQuestions.length > 0) {
    await createInterviewQuestions(
      prepareQuestionsForInsert(validatedQuestions, interviewConfigId)
    );
  }

  await invalidateWebCache([WEB_CACHE_TAGS.INTERVIEW_CONFIGS]);
}
