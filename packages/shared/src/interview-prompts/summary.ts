import { buildContentRichnessInstructions } from "../content-richness/content-richness-instructions";
import { OPINION_TAG_CRITERIA } from "../interview-report/opinion-tags-schema";
import { renderPromptTemplate } from "../prompts/template";
import { buildInterviewSubject } from "./subject-section";
import {
  INTERVIEW_PERSONA_TEMPLATE,
  INTERVIEW_SUMMARY_TEMPLATE,
} from "./templates";
import type { SummaryState } from "./turn-control";
import { renderSummaryState } from "./turn-state";
import type { InterviewConfig, PromptBillInput } from "./types";

/** 要約の状況を渡さないとき（初回の要約として扱う） */
const DEFAULT_SUMMARY_STATE: SummaryState = {
  phase: "first",
  remainingTurns: 3,
  canResume: false,
  isLast: false,
};

/**
 * 要約用システムプロンプトを構築（summaryフェーズ用）
 */
export function buildSummarySystemPrompt(
  {
    bill,
    interviewConfig,
    messages,
    summaryState = DEFAULT_SUMMARY_STATE,
    persona = INTERVIEW_PERSONA_TEMPLATE,
  }: {
    bill: PromptBillInput;
    interviewConfig: InterviewConfig;
    messages: Array<{ role: string; content: string; id?: string }>;
    /** 要約の状況。レポートだけを作り直す用途（再抽出など）では省略する */
    summaryState?: SummaryState;
    /** 聞き手の人物像（interview-persona の公開版） */
    persona?: string;
  },
  template: string = INTERVIEW_SUMMARY_TEMPLATE
): string {
  const themeDescription = interviewConfig?.description || "";
  const subject = buildInterviewSubject(bill, interviewConfig);

  // 会話履歴を {role}: {content} のフォーマットで連結
  // userでidあり → `user [msg_id:UUID]: 内容`
  const conversationLog = messages
    .map((m) => {
      if (m.role === "user" && m.id) {
        return `user [msg_id:${m.id}]: ${m.content}`;
      }
      return `${m.role}: ${m.content}`;
    })
    .join("\n");

  const reportInstructions = `# レポート（reportフィールド）に含めるべき内容

回答者に見せて確認してもらうのは final_text だけ。ほかの項目は画面に出さず、一覧の表示や分析に使う。

### 1. final_text（あなたの声のまとめ）
- 必ず書く。回答者が自分の意見として確認できる、です・ます調の一人称の1つの文章にする（例：「〜が気になっています。〜があればよいと思います。」）。見出し・箇条書き・番号は使わない
- 「〜と感じているようだ」「〜と考えている」など、外から分析する書き方をしない
- 回答者が話した事実・気持ち・考えだけを書く。話していない事情・動機・希望・提案を推測で足さない
- 同じ趣旨を繰り返さない。話が短ければ短いまとめでよい（目安は100〜300字。無理に伸ばさない）
- 回答の趣旨を変えたり、行政に都合のよい方向へ整えたりしない
- 「思いつかない」「特にない」と答えた観点は書かない。どの話題にもそう答えていて書くことがなければ、「特に困っていることはありません。」のように、本人の答えをそのまま1文にする

### 2. summary（見出し）
- 必ず書く。一覧で意見の見出しになる
- ユーザーの主張を100文字程度でまとめる（SNSのタイムラインに流れるような読みやすい長さ）
- 「」書きで書けるようなテキストにする（ただし実際に「」は記載しない）
- 堅い表現は避け、話し言葉に近いやわらかい表現にする
- 「〜すべき」「〜しなければならない」などの強い表現は使わず、「〜してほしい」「〜だと思う」「〜が大事」のような日常的な言い回しにする
- 抽象的な表現は避け、具体的で気持ちが伝わる内容にする

### 3. role_description（立場の詳細説明）
- 立場・属性の詳細説明（例：「10年間アジア航路を担当しており、フォワーダーとして豊富な実務経験を持つ」）
- ログ内の本人発言のみを根拠にする。発言に根拠があれば具体的な経歴・専門性を積極的に書いてよい
- ただし**過去の経歴は「元〜」「〜した経験がある」のように、現在の立場と誤読されない表現にする**（現職と過去職を区別する）

### 4. role_title（立場の短縮タイトル）
- role_descriptionを10文字以内で端的に表現したタイトル
- 例：「物流業者」「主婦」「教師」「IT企業経営者」など。発言に根拠のある具体的な立場を端的に表す
- **過去の経歴を現在の職業のように表記しない（過去の職歴なら「元〜」を付ける。例:「元復興関係職員」）**
- **重要**: 必ず10文字以内にすること

### 5. opinions（トピック）
- 0〜3件。件数は、話した論点の数で決める（発話の回数では決めない）
  - 別々の論点が1つなら1件、2つなら2件、3つ以上なら有益な順に3件
  - ほとんど話していない（「特にない」「わからない」が中心）なら0件にする。本人が言っていない意見を作って件数を埋めない
  - 同じ論点を言い換えて、件数を増やさない。見出しと同じことだけを書いたトピックは作らない
- **並び順**: 施策を検討する人（施策担当者・施策を理解したい人）にとって示唆として有益な順に並べること。具体性・建設性・独自性が高く、議論の論点を理解する助けになる主張を先頭に置く。配列の先頭ほど有益・重要な主張とする
- **ユーザー発言のみを根拠にする**: インタビュアー（assistant）の発言・言い換え・確認質問・提示した制度情報や数字を、ユーザーの意見として記載しない。インタビュアーによる要約や解釈は、ユーザーが明示的に同意した場合を除き根拠にしない
- **解釈の格上げをしない**: ユーザーが語った観察・経験談を、本人が明言していない要望・賛成・結論に変換しない（例:「人手が足りないと感じた」という経験談を、本人が言っていない「人員を増やす案に賛成」に変換しない）。本人が明示的に述べていない解釈を断定形で書かない
- 各主張には title（40文字以内）と content（120文字以内）を含める。title・content とも上記の制約（ユーザー発言のみ・格上げ禁止）に従う
- 各主張のsource_message_id には、根拠となるユーザー発言の msg_id を指定する（該当なしの場合はnull）
- 各主張の contextual_quote には、**source_message_id が指すユーザー発言からの逐語引用のみ**を入れる。言い換え・要約・複数発言の結合・語句の補完をしない。文脈が必要な場合のみ先頭に「（○○について）」を付けてよいが、引用本体は原文ママとする。**個人名などの固有名詞は含めない**（公開表示に使うため）。固有名詞を含む等で適切な逐語引用が切り出せなければnull
- 各主張の richness には、その主張の情報充実度を 0-100 の整数で評価して入れる。論点の明確さ・具体性（事例や数値）・影響への言及・提案の広がりを総合する。**content だけでなく contextual_quote（引用文）も含めて評価し、文脈の伴う具体的な引用ほど高くする**（引用が無い・曖昧なら低めにする）
- 各主張の concern には次の基準でタグを入れる: ${OPINION_TAG_CRITERIA.concern}
- 各主張の proposal には次の基準でタグを入れる:
${OPINION_TAG_CRITERIA.proposal}
- 各主張の reasoning_types には次の基準でタグを入れる:
${OPINION_TAG_CRITERIA.reasoningTypes}
- **重要**: 元の対話ログに書かれていないことは記載しない

### 6. ${buildContentRichnessInstructions()}

### 意見（opinions）の追加ルール
- 受け止めの選択は、理由・条件と一緒に1件にまとめる
- 「わからない」だけの話題から意見を作らない
- 提案は原文のまま残す。繊細な情報は一般化する
`;

  return renderPromptTemplate("interview-summary-system", template, {
    persona,
    summarySection: subject.summarySection,
    themeDescription: themeDescription || "（テーマ未設定）",
    conversationLog,
    summaryState: renderSummaryState(summaryState),
    reportInstructions,
  });
}
