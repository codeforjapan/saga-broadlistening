/**
 * 保存済みの要約メッセージの report を、今の形にそろえる純粋関数。
 * 要約の形が変わっても、旧メッセージの表示・抽出（インタビュー完了）が壊れないようにする。
 *
 * - final_text（回答者が確認する本文）と summary（見出し）のどちらかが無い
 *   → もう一方の文で補う（本文をコードで組み立てていた時期の report には final_text が無い）
 * - opinions に contextual_quote / richness / concern / proposal /
 *   reasoning_types が無い → null で補う（§4.0）
 *
 * report がオブジェクトでなければ、そのまま返す。
 */
export function normalizeLegacyReport(rawReport: unknown): unknown {
  if (!rawReport || typeof rawReport !== "object" || Array.isArray(rawReport)) {
    return rawReport;
  }

  const report = { ...rawReport } as Record<string, unknown>;
  report.final_text ||= report.summary;
  report.summary ||= report.final_text;
  if (Array.isArray(report.opinions)) {
    report.opinions = report.opinions.map((opinion) =>
      opinion && typeof opinion === "object"
        ? {
            contextual_quote: null,
            richness: null,
            concern: null,
            proposal: null,
            reasoning_types: null,
            ...opinion,
          }
        : opinion
    );
  }
  return report;
}
