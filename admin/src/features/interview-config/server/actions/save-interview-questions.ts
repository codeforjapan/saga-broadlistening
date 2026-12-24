"use server";

import { requireAdmin } from "@/features/auth/server/lib/auth-server";
import { getErrorMessage } from "@/lib/utils/get-error-message";
import type { InterviewQuestionsInput } from "../../shared/types";
import { replaceInterviewQuestions } from "../services/replace-interview-questions";

export type SaveInterviewQuestionsResult =
  | { success: true }
  | { success: false; error: string };

export async function saveInterviewQuestions(
  interviewConfigId: string,
  questions: InterviewQuestionsInput
): Promise<SaveInterviewQuestionsResult> {
  try {
    await requireAdmin();
    await replaceInterviewQuestions(interviewConfigId, questions);
    return { success: true };
  } catch (error) {
    console.error("Save interview questions error:", error);
    return {
      success: false,
      error: getErrorMessage(error, "質問の保存中にエラーが発生しました"),
    };
  }
}
