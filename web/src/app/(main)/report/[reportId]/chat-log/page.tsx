import type { Route } from "next";
import { redirect } from "next/navigation";
import { getInterviewChatLogLink } from "@/features/interview-config/shared/utils/interview-links";

interface ChatLogPageProps {
  params: Promise<{
    reportId: string;
  }>;
}

export default async function ChatLogPage({ params }: ChatLogPageProps) {
  const { reportId } = await params;

  redirect(getInterviewChatLogLink(reportId) as Route);
}
