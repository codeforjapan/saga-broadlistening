import "server-only";

import { notFound } from "next/navigation";
import { getLatestInterviewSession } from "@/features/interview-session/server/loaders/get-latest-interview-session";
import { KikasetePage } from "../../client/components/kikasete-page";
import { themeInterviewTarget } from "../../shared/types/interview-target";
import { selectPrimaryPolicyId } from "../../shared/utils/interview-visibility";
import { getInterviewConfigBySlug } from "../loaders/get-interview-config-by-slug";
import { getInterviewParticipationView } from "../loaders/get-interview-participation-view";

interface InterviewThemePageProps {
  slug: string;
}

/** テーマのきかせての扉（/interviews/[slug]、#158・#336） */
export async function InterviewThemePage({ slug }: InterviewThemePageProps) {
  const result = await getInterviewConfigBySlug(slug);

  if (!result) {
    notFound();
  }

  const { config, policies } = result;
  const [latestSession, participation] = await Promise.all([
    getLatestInterviewSession(config.id),
    getInterviewParticipationView(config),
  ]);

  return (
    <KikasetePage
      target={themeInterviewTarget(slug)}
      interviewConfig={config}
      sessionInfo={latestSession}
      participation={participation}
      policyId={selectPrimaryPolicyId(policies)}
    />
  );
}
