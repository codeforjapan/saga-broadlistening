/**
 * 半角カナ（句読点・濁点を含む U+FF61〜U+FF9F）だけを全角にする。
 * 「ﾋﾟ」のような濁点・半濁点付きの半角カナは2文字で構成され、分割配信の
 * Web フォントでは別ファイルに入るため、豆腐になることがある。
 * 文字列全体を NFKC にすると全角英数字・全角スペースまで半角になるので、半角カナに絞る。
 */
export function toFullWidthKana(text: string): string {
  return text.replace(/[\uFF61-\uFF9F]+/g, (kana) => kana.normalize("NFKC"));
}
