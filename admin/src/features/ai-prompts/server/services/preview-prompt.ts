import "server-only";
import { buildChatSystemPrompt } from "@mirai-gikai/shared/interview-prompts/chat-prompt";
import { buildInitialSystemPrompt } from "@mirai-gikai/shared/interview-prompts/initial-prompt";
import { getPublishedInterviewPersona } from "@mirai-gikai/shared/interview-prompts/published";
import { buildSummarySystemPrompt } from "@mirai-gikai/shared/interview-prompts/summary";
import {
  buildTurnTopics,
  computeSummaryState,
  computeTurnState,
} from "@mirai-gikai/shared/interview-prompts/turn-control";
import {
  isInterviewPromptKey,
  isPromptKey,
  type PromptKey,
} from "@mirai-gikai/shared/prompts/catalog";
import { toHomeChatContext } from "@mirai-gikai/shared/prompts/home-chat-context";
import { appendLanguageGuide } from "@mirai-gikai/shared/prompts/language-guide";
import { getPublishedLanguageGuide } from "@mirai-gikai/shared/prompts/published-language-guide";
import { renderPromptTemplate } from "@mirai-gikai/shared/prompts/template";
import { getPublicTopicAnalysis } from "@mirai-gikai/topic-analysis-core/public-server";
import { findInterviewConfigNameById } from "@mirai-gikai/topic-analysis-core/repository";
import { buildVoiceSummaryTopicsText } from "@mirai-gikai/topic-analysis-core/voice-summary";
import { toBillPromptVariables } from "../../shared/utils/preview-data";
import {
  inputError,
  previewNeedsInterviewConfig,
  previewPromptSchema,
} from "../../shared/utils/prompt-input";
import { findInterviewPreviewInput } from "../repositories/interview-preview-repository";
import {
  findPublishedPreviewBill,
  listHomePreviewBills,
} from "../repositories/preview-repository";

/** プロンプトの下書きを本番と同じ材料で組み立てて見せる。LLM は呼ばない。認可は呼び出し側で行う */
export async function previewPromptContent(
  input: unknown
): Promise<
  { success: true; content: string } | { success: false; error: string }
> {
  const parsed = previewPromptSchema.safeParse(input);
  if (!parsed.success || !isPromptKey(parsed.data.key))
    return {
      success: false,
      error: !parsed.success
        ? inputError(parsed.error)
        : "対象のプロンプトを選択してください。",
    };
  try {
    if (parsed.data.key === "voice-summary-system") {
      return {
        success: true,
        content: await previewVoiceSummaryPrompt(
          parsed.data.interviewConfigId ?? "",
          parsed.data.content
        ),
      };
    }
    if (isInterviewPromptKey(parsed.data.key)) {
      // 人物像と言葉づかいは変数を持たないので、そのまま見せる
      if (!previewNeedsInterviewConfig(parsed.data.key)) {
        return { success: true, content: parsed.data.content };
      }
      const input = await findInterviewPreviewInput(
        parsed.data.interviewConfigId ?? ""
      );
      if (!input)
        return { success: false, error: "意見募集が見つかりません。" };
      // 本番と同じく、公開版の人物像を先頭に入れる
      const persona = await getPublishedInterviewPersona();
      const topics = buildTurnTopics(input.questions);
      const { content, key } = parsed.data;
      if (key === "interview-initial-system") {
        return {
          success: true,
          content: buildInitialSystemPrompt({ topics, persona }, content),
        };
      }
      if (key === "interview-chat-system") {
        // 先頭から指定数の話題を1回ずつ聞いた直後の状況で組み立てる
        const metas = topics
          .slice(0, parsed.data.askedQuestionCount)
          .map((topic) => ({
            questionId: topic.id,
            stage: "chat" as const,
          }));
        return {
          success: true,
          content: buildChatSystemPrompt(
            {
              bill: input.bill,
              interviewConfig: input.interviewConfig,
              topics,
              turnState: computeTurnState({ topics, metas }),
              persona,
            },
            content
          ),
        };
      }
      // 要約方針は初回の要約の状況で組み立てる
      return {
        success: true,
        content: buildSummarySystemPrompt(
          {
            ...input,
            messages: parsed.data.conversation
              ? [{ role: "user", content: parsed.data.conversation }]
              : [],
            summaryState: computeSummaryState({
              topics,
              metas: [],
              phase: "first",
              forceClose: false,
            }),
            persona,
          },
          content
        ),
      };
    }
    // 本番と同じく、公開版の中立的な言葉づかいを末尾に入れる
    const [rendered, languageGuide] = await Promise.all([
      renderPublicChatPreview(
        parsed.data.key,
        parsed.data.content,
        parsed.data.billId
      ),
      getPublishedLanguageGuide(),
    ]);
    if (rendered === null)
      return { success: false, error: "公開済みの施策が見つかりません。" };
    return {
      success: true,
      content: appendLanguageGuide(rendered, languageGuide),
    };
  } catch (error) {
    console.error("AI prompt preview failed", error);
    return { success: false, error: "プレビューを作成できませんでした。" };
  }
}

/** トップページ・施策チャットのプロンプトを、プレビュー用の施策で埋める。施策が無ければ null */
async function renderPublicChatPreview(
  key: PromptKey,
  content: string,
  billId: string | undefined
): Promise<string | null> {
  if (key === "top-chat-system") {
    const bills = await listHomePreviewBills();
    return renderPromptTemplate(key, content, {
      billSummary: JSON.stringify(
        bills.map((bill) =>
          toHomeChatContext({
            policyName: bill.name,
            title: bill.title,
            summary: bill.summary,
            tags: bill.tags,
            isFeatured: bill.isFeatured,
          })
        )
      ),
    });
  }
  const bill = await findPublishedPreviewBill(
    billId ?? "",
    key === "bill-chat-system-hard" ? "hard" : "normal"
  );
  return bill
    ? renderPromptTemplate(key, content, toBillPromptVariables(bill))
    : null;
}

/** みんなの声のまとめの生成プロンプトを、選んだテーマの公開中のトピック分析で埋めて見せる */
async function previewVoiceSummaryPrompt(
  interviewConfigId: string,
  content: string
): Promise<string> {
  const [themeName, analysis] = await Promise.all([
    findInterviewConfigNameById(interviewConfigId),
    getPublicTopicAnalysis(interviewConfigId),
  ]);
  return renderPromptTemplate("voice-summary-system", content, {
    themeName: themeName ?? "",
    topicsText:
      analysis && analysis.topics.length > 0
        ? buildVoiceSummaryTopicsText(analysis.topics)
        : "（このテーマには公開中のトピック分析がありません）",
  });
}
