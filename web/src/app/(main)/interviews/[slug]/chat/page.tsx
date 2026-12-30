import type { Route } from "next";
import { notFound, redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const viewport = interviewChatViewport;

import { getBillById } from "@/features/bills/server/loaders/get-bill-by-id";
import { getInterviewConfigBySlug } from "@/features/interview-config/server/loaders/get-interview-config-by-slug";
import { getInterviewQuestions } from "@/features/interview-config/server/loaders/get-interview-questions";
import { themeInterviewTarget } from "@/features/interview-config/shared/types/interview-target";
import { getInterviewLPLink } from "@/features/interview-config/shared/utils/interview-links";
import { selectPrimaryPolicyId } from "@/features/interview-config/shared/utils/interview-visibility";
import { InterviewSessionErrorView } from "@/features/interview-session/client/components/interview-session-error-view";
import { InterviewChatSession } from "@/features/interview-session/server/components/interview-chat-session";
import {
  type InitializeInterviewChatResult,
  initializeInterviewChat,
} from "@/features/interview-session/server/loaders/initialize-interview-chat";
import { InterviewParticipationDeniedError } from "@/features/interview-session/server/services/resolve-interview-participation";
import { interviewChatViewport } from "@/features/interview-session/shared/constants/interview-chat-viewport";
import { setupRequestTelemetry } from "@/lib/telemetry/register";

interface ThemeChatPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function ThemeChatPage({ params }: ThemeChatPageProps) {
  const { slug } = await params;
  const result = await getInterviewConfigBySlug(slug);

  if (!result) {
    notFound();
  }

  const { config, policies } = result;
  const policyId = selectPrimaryPolicyId(policies);

  // 質問数を取得（プログレスバー用）。施策があればプロンプト用に併せて取得する
  const [questions, bill] = await Promise.all([
    getInterviewQuestions(config.id),
    policyId ? getBillById(policyId) : null,
  ]);

  const target = themeInterviewTarget(slug);

  let chat: InitializeInterviewChatResult;
  try {
    // 最初の質問を生成する LLM 呼び出しがこの描画中に走るので、そのトレースを送れるようにする
    await setupRequestTelemetry();
    chat = await initializeInterviewChat(config, bill);
  } catch (error) {
    // 参加条件を満たさない場合は回答を始めずに扉へ戻す（扉に回答方法の案内がある、#145）
    if (error instanceof InterviewParticipationDeniedError) {
      redirect(getInterviewLPLink(target) as Route);
    }
    console.error("Failed to initialize interview session (theme):", error);
    return <InterviewSessionErrorView target={target} />;
  }

  // 同意と対話の開始は扉で行う。進行中のセッションがなければ扉へ戻す（#336）
  if (chat.kind === "start") {
    redirect(getInterviewLPLink(target) as Route);
  }

  const { session, messages } = chat;
  return (
    <InterviewChatSession
      target={target}
      interviewConfigId={config.id}
      bill={
        bill
          ? { id: bill.id, title: bill.bill_content?.title ?? bill.name }
          : null
      }
      sessionId={session.id}
      initialMessages={messages}
      totalQuestions={questions.length}
      estimatedDuration={config.estimated_duration}
      sessionStartedAt={session.started_at}
      hasRated={session.rating != null}
      ratingEnabled={config.rating_enabled}
      chatLogPublic={config.chat_log_public}
      initialStage={session.stage}
    />
  );
}
