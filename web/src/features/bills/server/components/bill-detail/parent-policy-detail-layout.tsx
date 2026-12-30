import "server-only";

import { Container } from "@/components/layouts/container";
import type { DifficultyLevelEnum } from "@/features/bill-difficulty/shared/types";
import { KikaseteBox } from "@/features/interview-config/client/components/kikasete-box";
import { getKikaseteBox } from "@/features/interview-config/server/loaders/get-kikasete-box";
import { themeInterviewTarget } from "@/features/interview-config/shared/types/interview-target";
import type { KikaseteInterview } from "@/features/interview-config/shared/utils/kikasete-interview";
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
  /** 親施策につながるテーマ。なければきかせてボックスを出さない */
  interview: KikaseteInterview | null;
  isPreview: boolean;
}

/**
 * 親施策ページ（テーマの親ページ、#156・デザイン「2. 若者支援」）。
 * 白いページに、記事・関連の取組・使い方のヒント・きかせてボックスを縦に並べる。
 * みんなの声 まとめとトピックへは、受付が終わったあとのきかせてボックスから入る（#322）。
 */
export async function ParentPolicyDetailLayout({
  bill,
  currentDifficulty,
  childPolicies,
  interview,
  isPreview,
}: ParentPolicyDetailLayoutProps) {
  // テーマ型のルート（/interviews/[slug]）には preview 用の経路がないため、
  // preview でもきかせてボックスのリンクは公開ルートを指す（参加判定だけ preview 扱いにする）
  const target = interview ? themeInterviewTarget(interview.slug) : undefined;
  const kikasete = interview
    ? await getKikaseteBox(interview, isPreview)
    : null;

  return (
    // 施策ページの地は水色（MainLayout）なので、ここで白を敷く
    <div className="bg-white pb-8">
      <BillDetailClient
        bill={bill}
        currentDifficulty={currentDifficulty}
        hasInterviewConfig={interview?.isOpen ?? false}
        interviewParticipation={kikasete?.participation}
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
            <KikaseteBox {...kikasete.box} />
          </div>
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
