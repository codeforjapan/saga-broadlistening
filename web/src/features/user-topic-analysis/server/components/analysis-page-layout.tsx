import "server-only";

import { Info } from "lucide-react";
import type { ReactNode } from "react";
import type { BreadcrumbItem } from "@/components/ui/breadcrumb";
import { KikaseteBox } from "@/features/interview-config/client/components/kikasete-box";
import type { KikaseteBoxData } from "@/features/interview-config/server/loaders/get-kikasete-box";
import type { TopicAnalysisSubject } from "../../shared/utils/topic-analysis-subject";
import { TopicSubjectHeader } from "./topic-subject-header";

interface AnalysisPageLayoutProps {
  /** 見出し・戻り導線に使う対象。 */
  subject: TopicAnalysisSubject;
  /** 対象より下の階層（回答一覧など）。 */
  trail: BreadcrumbItem[];
  /** 見出し（絵文字込み）と、その右に出す件数テキスト。 */
  heading: string;
  count: string;
  /** 見出し下の説明ボックスの本文。 */
  notice: ReactNode;
  /** ページ下部のきかせてボックス。募集中でなければ null。 */
  kikasete: KikaseteBoxData | null;
  children: ReactNode;
}

/**
 * 回答一覧のページ枠。
 * パンくず／見出し／説明ボックス／きかせてボックスの並びと余白をここに集約する。
 * 中央1カラム（幅720px）にし、アクセントをきかせての緑にする（.theme-interview）。
 * 背景は水色をやめ、白いカードが浮いて見える薄いグレー（muted）にする（#159）。
 */
export function AnalysisPageLayout({
  subject,
  trail,
  heading,
  count,
  notice,
  kikasete,
  children,
}: AnalysisPageLayoutProps) {
  return (
    <div className="theme-interview min-h-dvh bg-muted pt-24 md:pt-0">
      <div className="mx-auto flex max-w-[720px] flex-col gap-8 px-4 pb-8 md:pt-8">
        <TopicSubjectHeader subject={subject} trail={trail} />

        <div className="flex flex-col gap-4">
          <h1 className="flex items-center gap-4 font-bold leading-9 text-foreground">
            <span className="text-[22px]">{heading}</span>
            <span className="text-[20px]">{count}</span>
          </h1>

          <div className="flex items-center gap-2.5 rounded-[10px] bg-yellow-400/20 px-3 py-2.5">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-[10px] bg-white">
              <Info className="size-3 text-yellow-700" />
            </span>
            <p className="text-[12px] leading-5 text-foreground">{notice}</p>
          </div>
        </div>

        {children}
        {kikasete && <KikaseteBox {...kikasete} />}
      </div>
    </div>
  );
}
