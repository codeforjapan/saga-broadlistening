import { describe, expect, it } from "vitest";
import { extractReportFromMessage } from "./report-extraction";

describe("extractReportFromMessage", () => {
  const validReport = {
    text: "まとめです",
    report: {
      final_text: "この施策には賛成です。",
      summary: "テスト要約",
      role_description: "一般市民です",
      role_title: "市民",
      opinions: [{ title: "意見1", content: "内容1", source_message_id: null }],
      content_richness: {
        total: 75,
        clarity: 80,
        specificity: 70,
        impact: 65,
        constructiveness: 85,
        reasoning: "よくまとまっています",
      },
    },
  };

  it("有効なJSONからレポートを抽出する（新フィールドが無い旧メッセージは null 補完）", () => {
    const result = extractReportFromMessage(JSON.stringify(validReport));
    expect(result).not.toBeNull();
    expect(result?.final_text).toBe("この施策には賛成です。");
    expect(result?.summary).toBe("テスト要約");
    expect(result?.opinions).toHaveLength(1);
    expect(result?.content_richness.total).toBe(75);
    // 後方互換: 旧メッセージには無い新フィールドが null で補完される
    expect(result?.opinions[0].contextual_quote).toBeNull();
  });

  it("final_text が無い旧メッセージは、見出しを本文にする", () => {
    const { final_text: _, ...legacyReport } = validReport.report;
    const result = extractReportFromMessage(
      JSON.stringify({ ...validReport, report: legacyReport })
    );
    expect(result?.final_text).toBe("テスト要約");
    expect(result?.summary).toBe("テスト要約");
  });

  it("見出しが null の旧メッセージは、final_text を見出しにする", () => {
    const legacy = {
      ...validReport,
      report: {
        ...validReport.report,
        summary: null,
      },
    };
    const result = extractReportFromMessage(JSON.stringify(legacy));
    expect(result?.summary).toBe("この施策には賛成です。");
  });

  it("新フィールド付きメッセージは contextual_quote を保持する", () => {
    const withNewFields = {
      ...validReport,
      report: {
        ...validReport.report,
        opinions: [
          {
            title: "意見1",
            content: "内容1",
            source_message_id: null,
            contextual_quote: "（施策について）賛成だ",
          },
        ],
      },
    };
    const result = extractReportFromMessage(JSON.stringify(withNewFields));
    expect(result?.opinions[0].contextual_quote).toBe("（施策について）賛成だ");
  });

  it("JSONでない文字列はnullを返す", () => {
    const result = extractReportFromMessage("普通のテキスト");
    expect(result).toBeNull();
  });

  it("reportフィールドがないJSONはnullを返す", () => {
    const result = extractReportFromMessage(JSON.stringify({ text: "テスト" }));
    expect(result).toBeNull();
  });

  it("reportのバリデーションが失敗したらnullを返す", () => {
    const invalid = {
      text: "テスト",
      report: {
        summary: "要約",
        // opinions・content_richness などが欠落している
      },
    };
    const result = extractReportFromMessage(JSON.stringify(invalid));
    expect(result).toBeNull();
  });

  it("空文字列はnullを返す", () => {
    const result = extractReportFromMessage("");
    expect(result).toBeNull();
  });

  it("情報充実度の小数値は丸められる", () => {
    const reportWithDecimalContentRichness = {
      text: "まとめ",
      report: {
        ...validReport.report,
        content_richness: {
          total: 75.4,
          clarity: 80.6,
          specificity: 70.5,
          impact: 65.1,
          constructiveness: 85.9,
          reasoning: "充実度テスト",
        },
      },
    };
    const result = extractReportFromMessage(
      JSON.stringify(reportWithDecimalContentRichness)
    );
    expect(result).not.toBeNull();
    expect(result?.content_richness.total).toBe(75);
    expect(result?.content_richness.clarity).toBe(81);
  });
});
