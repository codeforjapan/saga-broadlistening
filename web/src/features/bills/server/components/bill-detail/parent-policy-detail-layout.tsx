import "server-only";

import { VOICE_SUMMARY_LABEL } from "@mirai-gikai/branding/site";
import { Container } from "@/components/layouts/container";
import type { DifficultyLevelEnum } from "@/features/bill-difficulty/shared/types";
import { KikaseteBox } from "@/features/interview-config/client/components/kikasete-box";
import { getKikaseteBox } from "@/features/interview-config/server/loaders/get-kikasete-box";
import { themeInterviewTarget } from "@/features/interview-config/shared/types/interview-target";
import type { KikaseteInterview } from "@/features/interview-config/shared/utils/kikasete-interview";
import { TopicsPreviewSection } from "@/features/user-topic-analysis/server/components/topics-preview-section";
import { getPublicOpinionCount } from "@/features/user-topic-analysis/server/loaders/get-public-opinion-count";
import { getTopicAnalysisContext } from "@/features/user-topic-analysis/server/loaders/get-topic-analysis-context";
import { VoiceSummaryPreview } from "@/features/voice-summary/server/components/voice-summary-preview";
import { getPublishedVoiceSummary } from "@/features/voice-summary/server/loaders/get-published-voice-summary";
import { routes } from "@/lib/routes";
import { BillDetailClient } from "../../../client/components/bill-detail/bill-detail-client";
import { BillDisclaimer } from "../../../client/components/bill-detail/bill-disclaimer";
import type { BillWithContent } from "../../../shared/types";
import type { ChildPolicyCardView } from "../../../shared/utils/child-policy-card";
import { BillShareButtons } from "../share/bill-share-buttons";
import { BillContent } from "./bill-content";
import { PolicyArticleHeader } from "./policy-article-header";
import { PolicyHintsCard } from "./policy-hints-card";
import { RelatedPolicyCards } from "./related-policy-cards";
import { SectionDivider } from "./section-divider";

interface ParentPolicyDetailLayoutProps {
  bill: BillWithContent;
  currentDifficulty: DifficultyLevelEnum;
  childPolicies: ChildPolicyCardView[];
  /** 親施策につながるテーマ。なければきかせて・トピックの欄を出さない */
  interview: KikaseteInterview | null;
  isPreview: boolean;
}

/**
 * 親施策ページ（テーマの親ページ、#156・デザイン「2. 若者支援」）。
 * 白いページに、記事・関連の取組・使い方のヒント・きかせてボックス・まとめを縦に並べる。
 * インタビュー・トピックは親施策につながるテーマを軸にする。
 */
export async function ParentPolicyDetailLayout({
  bill,
  currentDifficulty,
  childPolicies,
  interview,
  isPreview,
}: ParentPolicyDetailLayoutProps) {
  // テーマ型のルート（/interviews/[slug]）には preview 用の経路がないため、
  // preview でもきかせて・トピックのリンクは公開ルートを指す（参加判定だけ preview 扱いにする）
  const target = interview ? themeInterviewTarget(interview.slug) : undefined;
  const [kikaseteResult, topicContext, publicOpinionCount] = await Promise.all([
    interview ? getKikaseteBox(interview, isPreview) : null,
    target ? getTopicAnalysisContext(target) : null,
    target ? getPublicOpinionCount(target) : 0,
  ]);
  const kikasete = kikaseteResult?.box ?? null;
  const voiceSummary = topicContext?.interviewConfig
    ? await getPublishedVoiceSummary(topicContext.interviewConfig.id)
    : null;

  return (
    // 施策ページの地は水色（MainLayout）なので、ここで白を敷く
    <div className="bg-white pb-8">
      <BillDetailClient
        bill={bill}
        currentDifficulty={currentDifficulty}
        hasInterviewConfig={interview?.isOpen ?? false}
        interviewParticipation={kikaseteResult?.participation}
        interviewTarget={target}
        chatSampleQuestions={[
          `${bill.name}のポイントは？`,
          "自分が使える制度はどれ？",
        ]}
      >
        <PolicyArticleHeader bill={bill} />
        <Container>
          <BillContent bill={bill} variant="plain" />
        </Container>
      </BillDetailClient>

      <Container>
        {childPolicies.length > 0 && (
          <div className="mt-11">
            <RelatedPolicyCards policies={childPolicies} />
            <SectionDivider />
          </div>
        )}
      </Container>

      <div className="mt-8">
        <PolicyHintsCard />
      </div>

      <Container>
        {kikasete && (
          <div className="mt-10">
            <KikaseteBox {...kikasete} />
          </div>
        )}

        {/* みんなの声のまとめ（まとめとトピックのプレビュー。どちらもなければ出さない） */}
        {target && interview && (voiceSummary || topicContext?.analysis) && (
          <section className="mt-10 flex flex-col gap-4">
            <h2 className="text-[22px] font-bold leading-9">
              {VOICE_SUMMARY_LABEL}
            </h2>
            <div className="flex flex-col gap-6 rounded-2xl bg-white p-4 shadow-raised md:p-6">
              {voiceSummary && (
                <VoiceSummaryPreview
                  summary={voiceSummary}
                  href={routes.interviewThemeSummary(interview.slug)}
                  linkLabel="まとめを見る"
                />
              )}
              {topicContext?.analysis && (
                <TopicsPreviewSection
                  target={target}
                  topics={topicContext.analysis.topics}
                  publicOpinionCount={publicOpinionCount}
                  // まとめへのリンクは、すぐ上のプレビューにある
                  summaryHref={null}
                />
              )}
            </div>
          </section>
        )}

        <SectionDivider />

        <div className="my-8">
          <BillShareButtons bill={bill} />
        </div>

        <div className="my-8">
          <BillDisclaimer />
        </div>
      </Container>
    </div>
  );
}
