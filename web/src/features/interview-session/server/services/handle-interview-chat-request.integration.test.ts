import {
  adminClient,
  cleanupTestUser,
  createTestInterviewData,
  createTestUser,
  type TestUser,
} from "@test-utils/utils";
import { convertArrayToReadableStream, MockLanguageModelV3 } from "ai/test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { InterviewConfig } from "@/features/interview-config/server/loaders/get-interview-config-admin";
import { createStreamMock } from "@/test-utils/mock-language-model";
import type { InterviewSession } from "../../shared/types";
import {
  InterviewAlreadyCompletedError,
  InterviewSessionNotStartedError,
} from "../../shared/types/errors";
import { findInterviewMessagesBySessionId } from "../repositories/interview-session-repository";
import { handleInterviewChatRequest } from "./handle-interview-chat-request";

type CapturedPrompt = Array<{ role: string; content?: unknown }>;

/**
 * モデルが受け取った prompt（変換後のメッセージ列）を記録する streamText 用モック。
 * 末尾が user メッセージで終わっているか・履歴が二重送信されていないかの検証に使う。
 */
function createCapturingStreamMock(text: string): {
  model: MockLanguageModelV3;
  prompts: CapturedPrompt[];
} {
  const prompts: CapturedPrompt[] = [];
  const model = new MockLanguageModelV3({
    doStream: async (options) => {
      prompts.push(options.prompt as CapturedPrompt);
      return {
        stream: convertArrayToReadableStream([
          { type: "stream-start" as const, warnings: [] as [] },
          { type: "text-start" as const, id: "text-1" },
          { type: "text-delta" as const, id: "text-1", delta: text },
          { type: "text-end" as const, id: "text-1" },
          {
            type: "finish" as const,
            usage: {
              inputTokens: {
                total: 0,
                noCache: 0,
                cacheRead: 0,
                cacheWrite: 0,
              },
              outputTokens: { total: 0, text: 0, reasoning: 0 },
            },
            finishReason: { unified: "stop" as const, raw: undefined },
          },
        ]),
      };
    },
  });
  return { model, prompts };
}

/**
 * Response のボディストリームを全て読み込む。
 * onFinish コールバックを発火させるために必要。
 */
async function consumeResponseStream(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let result = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    result += decoder.decode(value, { stream: true });
  }
  return result;
}

// interviewChatTextSchema に準拠したモックレスポンス
const validChatResponse = JSON.stringify({
  question_id: "Q2",
  topic_title: "ふだんの場面",
  text: "施策についてのご意見をお聞かせください。",
  end_request: false,
});

const endRequestChatResponse = JSON.stringify({
  question_id: "Q1",
  topic_title: "関わり",
  text: "わかりました。ここまでのお話をまとめますね。",
  end_request: true,
});

// interviewChatWithReportSchema に準拠したモックレスポンス
const validSummaryResponse = JSON.stringify({
  text: "インタビューのまとめです。ご協力ありがとうございました。",
  summary_response: "none",
  report: {
    final_text: "この施策に賛成です。社会全体の利益になると思います。",
    summary: "テスト施策への意見",
    role_description: "一般市民として施策に関心がある",
    role_title: "会社員",
    opinions: [
      {
        title: "賛成の理由",
        content: "社会全体の利益になると考える",
        source_message_id: null,
        contextual_quote: null,
        richness: 70,
        concern: null,
        proposal: null,
        reasoning_types: null,
      },
    ],
    content_richness: {
      total: 70,
      clarity: 80,
      specificity: 60,
      impact: 70,
      constructiveness: 65,
      reasoning: "明確な意見表明があり、具体的な理由も述べられている",
    },
  },
});

/** 保存された assistant メッセージの JSON を読む */
function parseStored(content: string): Record<string, unknown> {
  return JSON.parse(content) as Record<string, unknown>;
}

describe("handleInterviewChatRequest 統合テスト", () => {
  let testUser: TestUser;
  let sessionId: string;
  let session: InterviewSession;
  let config: InterviewConfig;
  let cleanupInterviewData: () => Promise<void>;

  beforeEach(async () => {
    testUser = await createTestUser();
    const data = await createTestInterviewData(testUser.id);
    sessionId = data.session.id;
    session = data.session;
    config = data.config;
    cleanupInterviewData = data.cleanup;
  });

  afterEach(async () => {
    await cleanupInterviewData();
    await cleanupTestUser(testUser.id);
  });

  describe("認可", () => {
    it("公開してよい意見募集でないときはエラーになり、対話を始めない", async () => {
      const mockModel = createStreamMock([validChatResponse]);

      await expect(
        handleInterviewChatRequest({
          messages: [{ role: "user", content: "こんにちは" }],
          interviewConfigId: config.id,
          userId: testUser.id,
          deps: {
            chatModel: mockModel,
            // 下書き・終了・未公開施策のテーマでは resolveInterviewChatContext が null を返す
            resolveContext: async () => null,
            getSession: async () => session,
            getMessages: async () => [],
          },
        })
      ).rejects.toThrow("Interview config not found");

      const messages = await findInterviewMessagesBySessionId(sessionId);
      expect(messages).toHaveLength(0);
    });
  });

  describe("chatフェーズ", () => {
    let questionIds: string[];

    beforeEach(async () => {
      const { data, error } = await adminClient
        .from("interview_questions")
        .insert([
          {
            interview_config_id: config.id,
            question: "関わりはありますか？",
            question_order: 1,
            quick_replies: null,
          },
          {
            interview_config_id: config.id,
            question: "ふだんの場面を教えてください",
            question_order: 2,
            quick_replies: ["思い出せない"],
          },
        ])
        .select("id, question_order");
      if (error) throw error;
      questionIds = data
        .sort((a, b) => a.question_order - b.question_order)
        .map((q) => q.id);
    });

    it("ユーザーメッセージとassistantメッセージがDBに保存される", async () => {
      const mockModel = createStreamMock([validChatResponse]);

      const response = await handleInterviewChatRequest({
        messages: [
          { role: "user", content: "この施策についてどう思いますか？" },
        ],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          chatModel: mockModel,
          resolveContext: async () => ({
            interviewConfig: config,
            bill: null,
            policyId: null,
            isPreview: false,
          }),
          getSession: async () => session,
          getMessages: async () => [],
        },
      });

      expect(response.status).toBe(200);
      await consumeResponseStream(response);

      // onFinish は非同期のため少し待つ
      await new Promise((resolve) => setTimeout(resolve, 300));

      const messages = await findInterviewMessagesBySessionId(sessionId);

      // user: 1件 + assistant: 1件
      expect(messages).toHaveLength(2);
      expect(messages[0].role).toBe("user");
      expect(messages[0].content).toBe("この施策についてどう思いますか？");
      expect(messages[1].role).toBe("assistant");
      // question_id は Q番号から質問のIDに読み替え、初めて聞く質問には選択肢を付けて保存する
      expect(parseStored(messages[1].content)).toMatchObject({
        text: "施策についてのご意見をお聞かせください。",
        question_id: questionIds[1],
        stage: "chat",
        next_stage: "chat",
        quick_replies: ["思い出せない", "この質問はとばす"],
      });
    });

    it("セッションと発話は渡された利用者のものを DB から読む", async () => {
      const resolveContext = async () => ({
        interviewConfig: config,
        bill: null,
        policyId: null,
        isPreview: false,
      });

      const response = await handleInterviewChatRequest({
        messages: [{ role: "user", content: "通勤が大変です" }],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          chatModel: createStreamMock([validChatResponse]),
          resolveContext,
        },
      });
      expect(response.status).toBe(200);
      await consumeResponseStream(response);
      await new Promise((resolve) => setTimeout(resolve, 300));

      const messages = await findInterviewMessagesBySessionId(sessionId);
      expect(messages.map((message) => message.role)).toEqual([
        "user",
        "assistant",
      ]);

      // ほかの利用者のセッションは読まない
      const otherUser = await createTestUser();
      try {
        await expect(
          handleInterviewChatRequest({
            messages: [{ role: "user", content: "こんにちは" }],
            interviewConfigId: config.id,
            userId: otherUser.id,
            deps: {
              chatModel: createStreamMock([validChatResponse]),
              resolveContext,
            },
          })
        ).rejects.toBeInstanceOf(InterviewSessionNotStartedError);
      } finally {
        await cleanupTestUser(otherUser.id);
      }
    });

    it("システム全体の予算上限に達していたら、回答を保存せずに止める", async () => {
      const limitReached = new Error("system cost limit reached");

      await expect(
        handleInterviewChatRequest({
          messages: [{ role: "user", content: "通勤が大変です" }],
          interviewConfigId: config.id,
          userId: testUser.id,
          checkSystemCost: async () => {
            throw limitReached;
          },
          deps: {
            chatModel: createStreamMock([validChatResponse]),
            resolveContext: async () => ({
              interviewConfig: config,
              bill: null,
              policyId: null,
              isPreview: false,
            }),
            getSession: async () => session,
            getMessages: async () => [],
          },
        })
      ).rejects.toBe(limitReached);

      expect(await findInterviewMessagesBySessionId(sessionId)).toEqual([]);
    });

    it("前処理の各段階の時間を Server-Timing で返し、本文の JSON は壊さない", async () => {
      const response = await handleInterviewChatRequest({
        messages: [{ role: "user", content: "あります" }],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          chatModel: createStreamMock([validChatResponse]),
          resolveContext: async () => ({
            interviewConfig: config,
            bill: null,
            policyId: null,
            isPreview: false,
          }),
          getSession: async () => session,
          getMessages: async () => [],
        },
      });

      const serverTiming = response.headers.get("Server-Timing") ?? "";
      for (const stage of [
        "resolve-context",
        "get-session",
        "save-user-message",
        "get-messages",
        "get-questions",
        "load-session-and-messages",
        "build-prompt",
        "preprocess",
      ]) {
        expect(serverTiming).toMatch(new RegExp(`${stage};dur=\\d+\\.\\d`));
      }

      expect(JSON.parse(await consumeResponseStream(response))).toMatchObject({
        text: "施策についてのご意見をお聞かせください。",
        next_stage: "chat",
      });
    });

    it("最初の話題の発話の上限を使い切ったら、次の話題に進めて選択肢ボタンを注入する", async () => {
      const mockModel = createStreamMock([validChatResponse]);
      // 話題ごとの発話の上限（5回）まで Q1 で発話した履歴
      const askedOnFirstTopic = Array.from({ length: 5 }, (_, i) => ({
        id: `m${i + 1}`,
        interview_session_id: sessionId,
        is_initial_question: false,
        role: "assistant" as const,
        content: JSON.stringify({
          text: "関わりは？",
          question_id: questionIds[0],
        }),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));

      const response = await handleInterviewChatRequest({
        messages: [{ role: "user", content: "あります" }],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          chatModel: mockModel,
          resolveContext: async () => ({
            interviewConfig: config,
            bill: null,
            policyId: null,
            isPreview: false,
          }),
          getSession: async () => session,
          getMessages: async () => askedOnFirstTopic,
        },
      });

      const body = JSON.parse(await consumeResponseStream(response));
      expect(body.resolved_question_id).toBe(questionIds[1]);
      expect(body.next_stage).toBe("chat");
      expect(body.quick_replies).toEqual(["思い出せない", "この質問はとばす"]);
    });

    it("終えたいと言われたら要約へ進め、続けて要約を取りにいくよう知らせる", async () => {
      const mockModel = createStreamMock([endRequestChatResponse]);

      const response = await handleInterviewChatRequest({
        messages: [{ role: "user", content: "もうやめたいです" }],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          chatModel: mockModel,
          resolveContext: async () => ({
            interviewConfig: config,
            bill: null,
            policyId: null,
            isPreview: false,
          }),
          getSession: async () => session,
          getMessages: async () => [],
        },
      });

      const body = JSON.parse(await consumeResponseStream(response));
      expect(body.next_stage).toBe("summary");
      expect(body.chain_summary).toBe(true);

      await new Promise((resolve) => setTimeout(resolve, 300));
      const { data: updated } = await adminClient
        .from("interview_sessions")
        .select("stage")
        .eq("id", sessionId)
        .single();
      expect(updated).toEqual({ stage: "summary" });
    });

    it("空白のみのユーザーメッセージはDBに保存されない", async () => {
      const mockModel = createStreamMock([validChatResponse]);

      const response = await handleInterviewChatRequest({
        messages: [{ role: "user", content: "   " }],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          chatModel: mockModel,
          resolveContext: async () => ({
            interviewConfig: config,
            bill: null,
            policyId: null,
            isPreview: false,
          }),
          getSession: async () => session,
          getMessages: async () => [],
        },
      });

      expect(response.status).toBe(200);
      await consumeResponseStream(response);
      await new Promise((resolve) => setTimeout(resolve, 300));

      const messages = await findInterviewMessagesBySessionId(sessionId);

      // assistant のみ保存される（空白のuserメッセージはスキップ）
      expect(messages).toHaveLength(1);
      expect(messages[0].role).toBe("assistant");
    });

    it("リトライ時はユーザーメッセージが重複して保存されない", async () => {
      // 事前にユーザーメッセージを保存しておく（リトライ前の元のメッセージ）
      await adminClient.from("interview_messages").insert({
        interview_session_id: sessionId,
        role: "user",
        content: "この施策についてどう思いますか？",
      });

      const mockModel = createStreamMock([validChatResponse]);

      const response = await handleInterviewChatRequest({
        messages: [
          { role: "user", content: "この施策についてどう思いますか？" },
        ],
        interviewConfigId: config.id,
        isRetry: true,
        userId: testUser.id,
        deps: {
          chatModel: mockModel,
          resolveContext: async () => ({
            interviewConfig: config,
            bill: null,
            policyId: null,
            isPreview: false,
          }),
          getSession: async () => session,
          getMessages: async () => [],
        },
      });

      await consumeResponseStream(response);
      await new Promise((resolve) => setTimeout(resolve, 300));

      const messages = await findInterviewMessagesBySessionId(sessionId);

      // user: 1件（重複なし）+ assistant: 1件 = 2件
      expect(messages).toHaveLength(2);
      expect(messages[0].role).toBe("user");
      expect(messages[1].role).toBe("assistant");
    });
  });

  describe("summaryフェーズ", () => {
    let summarySession: InterviewSession;

    beforeEach(() => {
      summarySession = { ...session, stage: "summary" };
    });

    it("ユーザーメッセージとassistantメッセージがDBに保存される", async () => {
      const mockModel = createStreamMock([validSummaryResponse]);

      const response = await handleInterviewChatRequest({
        messages: [{ role: "user", content: "まとめてください" }],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          summaryModel: mockModel,
          resolveContext: async () => ({
            interviewConfig: config,
            bill: null,
            policyId: null,
            isPreview: false,
          }),
          getSession: async () => summarySession,
          getMessages: async () => [],
        },
      });

      expect(response.status).toBe(200);
      await consumeResponseStream(response);
      await new Promise((resolve) => setTimeout(resolve, 300));

      const messages = await findInterviewMessagesBySessionId(sessionId);

      // user: 1件 + assistant: 1件
      expect(messages).toHaveLength(2);
      expect(messages[0].role).toBe("user");
      expect(messages[0].content).toBe("まとめてください");
      expect(messages[1].role).toBe("assistant");
      expect(parseStored(messages[1].content)).toMatchObject({
        stage: "summary",
        next_stage: "summary",
        summary_response: "none",
      });
    });

    it("chat→summary 自動遷移（末尾が assistant）でもモデルへは user メッセージで終わる列を渡す", async () => {
      // クライアントの自動サマリーリクエストを再現：新しい user メッセージなしで
      // 末尾が assistant のメッセージ列を送る。Anthropic 系は user で終わる必要がある。
      const { model, prompts } =
        createCapturingStreamMock(validSummaryResponse);

      const response = await handleInterviewChatRequest({
        messages: [
          { role: "user", content: "賛成です" },
          { role: "assistant", content: "最後の質問です。他にありますか？" },
        ],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          summaryModel: model,
          resolveContext: async () => ({
            interviewConfig: config,
            bill: null,
            policyId: null,
            isPreview: false,
          }),
          getSession: async () => summarySession,
          getMessages: async () => [],
        },
      });

      expect(response.status).toBe(200);
      await consumeResponseStream(response);
      await new Promise((resolve) => setTimeout(resolve, 300));

      // モデルに渡された prompt の末尾が user メッセージであること
      expect(prompts).toHaveLength(1);
      expect(prompts[0].at(-1)?.role).toBe("user");

      // 会話履歴はシステムプロンプトに含まれるため、メッセージ列には
      // 合成 user メッセージ1件のみを渡す（履歴の二重送信を防ぐ）
      const nonSystemMessages = prompts[0].filter((m) => m.role !== "system");
      expect(nonSystemMessages).toHaveLength(1);

      // 補った user メッセージは DB に保存されない（assistant の出力のみ保存）
      const messages = await findInterviewMessagesBySessionId(sessionId);
      expect(messages).toHaveLength(1);
      expect(messages[0].role).toBe("assistant");
      expect(parseStored(messages[0].content).stage).toBe("summary");
    });

    it("レポート修正依頼（末尾が user）では末尾の user メッセージのみをモデルへ渡す", async () => {
      const { model, prompts } =
        createCapturingStreamMock(validSummaryResponse);

      const response = await handleInterviewChatRequest({
        messages: [
          { role: "user", content: "賛成です" },
          { role: "assistant", content: "レポート案です" },
          { role: "user", content: "もっと簡潔にしてください" },
        ],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          summaryModel: model,
          resolveContext: async () => ({
            interviewConfig: config,
            bill: null,
            policyId: null,
            isPreview: false,
          }),
          getSession: async () => summarySession,
          getMessages: async () => [],
        },
      });

      expect(response.status).toBe(200);
      await consumeResponseStream(response);
      await new Promise((resolve) => setTimeout(resolve, 300));

      // 履歴はシステムプロンプト側にあるため、メッセージ列は末尾の user 1件のみ
      expect(prompts).toHaveLength(1);
      const nonSystemMessages = prompts[0].filter((m) => m.role !== "system");
      expect(nonSystemMessages).toHaveLength(1);
      expect(nonSystemMessages[0].role).toBe("user");
      expect(JSON.stringify(nonSystemMessages[0].content)).toContain(
        "もっと簡潔にしてください"
      );

      // 会話履歴（修正依頼を含む）はシステムプロンプトに含まれること
      const systemMessage = prompts[0].find((m) => m.role === "system");
      expect(JSON.stringify(systemMessage?.content)).toContain("賛成です");
      expect(JSON.stringify(systemMessage?.content)).toContain(
        "もっと簡潔にしてください"
      );

      // 修正依頼の user メッセージと assistant の出力が DB に保存されること
      const messages = await findInterviewMessagesBySessionId(sessionId);
      expect(messages).toHaveLength(2);
      expect(messages[0].role).toBe("user");
      expect(messages[0].content).toBe("もっと簡潔にしてください");
      expect(messages[1].role).toBe("assistant");
    });

    it("summaryフェーズではsummaryModelが使用される（chatModelは無視される）", async () => {
      const summaryMock = createStreamMock([validSummaryResponse]);
      // chatModel は summary フェーズでは使用されないはずだが注入する
      const chatMock = createStreamMock([
        '{"text":"これは呼ばれてはいけない"}',
      ]);

      const response = await handleInterviewChatRequest({
        messages: [{ role: "user", content: "まとめてください" }],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          summaryModel: summaryMock,
          chatModel: chatMock,
          resolveContext: async () => ({
            interviewConfig: config,
            bill: null,
            policyId: null,
            isPreview: false,
          }),
          getSession: async () => summarySession,
          getMessages: async () => [],
        },
      });

      await consumeResponseStream(response);
      await new Promise((resolve) => setTimeout(resolve, 300));

      const messages = await findInterviewMessagesBySessionId(sessionId);

      // summaryModel の出力が保存されていること
      expect(messages).toHaveLength(2);
      expect(parseStored(messages[1].content).text).toBe(
        "インタビューのまとめです。ご協力ありがとうございました。"
      );
    });
  });

  describe("ステージ制御", () => {
    let questionIds: string[];

    beforeEach(async () => {
      const { data, error } = await adminClient
        .from("interview_questions")
        .insert([
          {
            interview_config_id: config.id,
            question: "関わりはありますか？",
            question_order: 1,
          },
          {
            interview_config_id: config.id,
            question: "ほかに伝えたいことはありますか？",
            question_order: 2,
            quick_replies: ["特にない"],
          },
        ])
        .select("id, question_order");
      if (error) throw error;
      questionIds = data
        .sort((a, b) => a.question_order - b.question_order)
        .map((q) => q.id);
    });

    /** chat ステージの assistant 発話の履歴 */
    function chatHistory(ids: (string | null)[]) {
      return ids.map((questionId, i) => ({
        id: `m${i + 1}`,
        interview_session_id: sessionId,
        is_initial_question: false,
        role: "assistant" as const,
        content: JSON.stringify({
          text: "質問",
          question_id: questionId,
          stage: "chat",
        }),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
    }

    function baseDeps(overrides: {
      session?: InterviewSession | null;
      history?: ReturnType<typeof chatHistory>;
    }) {
      return {
        resolveContext: async () => ({
          interviewConfig: config,
          bill: null,
          policyId: null,
          isPreview: false,
        }),
        getSession: async () =>
          overrides.session === undefined ? session : overrides.session,
        getMessages: async () => overrides.history ?? [],
      };
    }

    async function readStage() {
      const { data } = await adminClient
        .from("interview_sessions")
        .select("stage")
        .eq("id", sessionId)
        .single();
      return data?.stage;
    }

    it("質問の発話が上限に達したら、生成前に要約へ入る", async () => {
      // 質問2つ × 10 = 20回。最初の発話を除いて20回使い切った履歴
      const history = chatHistory([
        questionIds[0],
        ...Array<string>(20).fill(questionIds[0]),
      ]);
      const response = await handleInterviewChatRequest({
        messages: [{ role: "user", content: "はい" }],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          ...baseDeps({ history }),
          summaryModel: createStreamMock([validSummaryResponse]),
        },
      });

      const body = JSON.parse(await consumeResponseStream(response));
      expect(body.next_stage).toBe("summary");
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(await readStage()).toBe("summary");
    });

    it("対話中に「終える」を押すと、発言を保存せずに要約へ入る", async () => {
      const response = await handleInterviewChatRequest({
        messages: [{ role: "assistant", content: "関わりはありますか？" }],
        interviewConfigId: config.id,
        action: "end",
        userId: testUser.id,
        deps: {
          ...baseDeps({ history: chatHistory([questionIds[0]]) }),
          summaryModel: createStreamMock([validSummaryResponse]),
        },
      });

      const body = JSON.parse(await consumeResponseStream(response));
      expect(body.next_stage).toBe("summary");
      await new Promise((resolve) => setTimeout(resolve, 300));

      const messages = await findInterviewMessagesBySessionId(sessionId);
      expect(messages.map((m) => m.role)).toEqual(["assistant"]);
      expect(parseStored(messages[0].content)).toMatchObject({
        stage: "summary",
        summary_response: "none",
      });
      expect(await readStage()).toBe("summary");
    });

    it("要約中に「終える」を押すと、締めて要約の段階を終える", async () => {
      const summaryMessage = {
        id: "s1",
        interview_session_id: sessionId,
        is_initial_question: false,
        role: "assistant" as const,
        content: JSON.stringify({ text: "まとめ", stage: "summary" }),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const response = await handleInterviewChatRequest({
        messages: [{ role: "assistant", content: "まとめ" }],
        interviewConfigId: config.id,
        action: "end",
        userId: testUser.id,
        deps: {
          ...baseDeps({
            session: { ...session, stage: "summary" },
            history: [...chatHistory([questionIds[0]]), summaryMessage],
          }),
          summaryModel: createStreamMock([
            JSON.stringify({
              text: "ありがとうございました。",
              summary_response: "other",
              report: null,
            }),
          ]),
        },
      });

      const body = JSON.parse(await consumeResponseStream(response));
      expect(body.next_stage).toBe("summary_complete");
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(await readStage()).toBe("summary_complete");
    });

    it("要約に入った直後に「終える」が再送されても、要約を見せずに締めない", async () => {
      // 前回の「終える」でステージは summary になったが、要約の生成に失敗した状態
      const response = await handleInterviewChatRequest({
        messages: [{ role: "assistant", content: "関わりはありますか？" }],
        interviewConfigId: config.id,
        action: "end",
        userId: testUser.id,
        deps: {
          ...baseDeps({
            session: { ...session, stage: "summary" },
            history: chatHistory([questionIds[0]]),
          }),
          summaryModel: createStreamMock([validSummaryResponse]),
        },
      });

      const body = JSON.parse(await consumeResponseStream(response));
      expect(body.next_stage).toBe("summary");
    });

    it("最後の話題で wrap_up が返ったら要約へ進め、保存内容と注入した値がそろう", async () => {
      const response = await handleInterviewChatRequest({
        messages: [{ role: "user", content: "特にないです" }],
        interviewConfigId: config.id,
        userId: testUser.id,
        deps: {
          ...baseDeps({
            history: chatHistory([questionIds[0], questionIds[1]]),
          }),
          chatModel: createStreamMock([
            JSON.stringify({
              question_id: "Q2",
              topic_title: "言い足し",
              text: "ありがとうございます。ここまでのお話をまとめますね。",
              end_request: false,
              wrap_up: true,
            }),
          ]),
        },
      });

      const body = JSON.parse(await consumeResponseStream(response));
      expect(body.next_stage).toBe("summary");
      expect(body.chain_summary).toBe(true);
      // ストリームを読み切った時点で、保存とステージ更新は終わっている

      const messages = await findInterviewMessagesBySessionId(sessionId);
      const stored = parseStored(messages[messages.length - 1].content);
      expect(stored.question_id).toBe(body.resolved_question_id);
      expect(stored.topic_title).toBe(body.resolved_topic_title);
      expect(stored.quick_replies).toEqual(body.quick_replies);
      expect(stored.next_stage).toBe(body.next_stage);
      expect(await readStage()).toBe("summary");
    });

    it("要約の段階を終えたセッションへの送信は拒否する", async () => {
      await expect(
        handleInterviewChatRequest({
          messages: [{ role: "user", content: "追加です" }],
          interviewConfigId: config.id,
          userId: testUser.id,
          deps: baseDeps({
            session: { ...session, stage: "summary_complete" },
          }),
        })
      ).rejects.toBeInstanceOf(InterviewAlreadyCompletedError);

      expect(await findInterviewMessagesBySessionId(sessionId)).toHaveLength(0);
    });

    it("開始していない（セッションがない）ときは拒否し、セッションを作らない", async () => {
      await expect(
        handleInterviewChatRequest({
          messages: [{ role: "user", content: "こんにちは" }],
          interviewConfigId: config.id,
          userId: testUser.id,
          deps: baseDeps({ session: null }),
        })
      ).rejects.toBeInstanceOf(InterviewSessionNotStartedError);
    });
  });
});
