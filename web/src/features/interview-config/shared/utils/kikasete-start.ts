import type { InterviewParticipationView } from "../types/interview-participation-view";

/** きかせてカードのボタンの出し方 */
export type KikaseteStart =
  /** 募集中。「はじめる」 */
  | { kind: "link"; href: string }
  /** 外部アプリからだけ回答できるテーマを、アプリ外から見ている（#145 の案内に差し替える） */
  | {
      kind: "guide";
      participation: Extract<InterviewParticipationView, { kind: "guide" }>;
    }
  /** 受付終了・まとめの公開前。押せない「ご意見の受付は終了しました」 */
  | { kind: "closed" }
  /** 受付終了・まとめの公開後。受付終了の注記と「みんなの声を見る」 */
  | { kind: "result"; href: string };

/** きかせてカードの「あなたの声を見る」の出し方 */
export type KikaseteYourVoice =
  /** 回答済み */
  | { kind: "link"; href: string }
  /** 募集中・未回答。回答すると見られることが分かるよう、押せない文字で出す */
  | { kind: "disabled" }
  /** 受付終了・未回答 */
  | { kind: "hidden" };

export interface KikaseteDisplay {
  start: KikaseteStart;
  yourVoice: KikaseteYourVoice;
}

/**
 * きかせてカードの出し方を、募集の状態（募集中・受付終了・まとめの公開後）と回答の有無から決める（#322）。
 * 募集中にまとめを公開していても、募集中として扱う。
 * 終わったテーマの結果はアプリ外からも読めるので、参加条件の案内は募集中のときだけ出す。
 */
export function resolveKikaseteDisplay({
  isOpen,
  startHref,
  summaryHref,
  yourReportHref,
  participation,
}: {
  isOpen: boolean;
  startHref: string;
  /** みんなの声 まとめのページ。まとめの公開前は null */
  summaryHref: string | null;
  /** 「あなたの声のまとめ」のページ。回答していなければ null */
  yourReportHref: string | null;
  participation: InterviewParticipationView;
}): KikaseteDisplay {
  const yourVoice: KikaseteYourVoice = yourReportHref
    ? { kind: "link", href: yourReportHref }
    : { kind: isOpen ? "disabled" : "hidden" };

  if (!isOpen) {
    return {
      start: summaryHref
        ? { kind: "result", href: summaryHref }
        : { kind: "closed" },
      yourVoice,
    };
  }
  if (participation.kind === "guide") {
    return { start: { kind: "guide", participation }, yourVoice };
  }
  return { start: { kind: "link", href: startHref }, yourVoice };
}
