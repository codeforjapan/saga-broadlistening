import type { Route } from "next";
import { redirect } from "next/navigation";
import { getInterviewChatLogLink } from "@/features/interview-config/shared/utils/interview-links";

interface ChatLogPageProps {
  params: Promise<{
    reportId: string;
  }>;
  searchParams: Promise<{
    from?: string;
  }>;
}

export default async function ChatLogPage({
  params,
  searchParams,
}: ChatLogPageProps) {
  const { reportId } = await params;
  const { from } = await searchParams;

  redirect(
    getInterviewChatLogLink(
      reportId,
      from === "opinions" ? from : undefined
    ) as Route
  );
}
