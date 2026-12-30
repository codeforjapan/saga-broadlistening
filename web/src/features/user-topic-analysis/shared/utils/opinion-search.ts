/** 文を、探している言葉と一致した部分とそれ以外に分けたもの */
export type TextPart = { text: string; isMatch: boolean };

/** 1文字ずつに分ける。半角カナの「ﾊﾞ」のように濁点が離れているものは、まとめて1文字にする */
function toChars(text: string): string[] {
  return text.match(/[\s\S][\p{M}\uFF9E\uFF9F]*/gu) ?? [];
}

/** 全角と半角、大文字と小文字の違いを無視して比べるための形にする */
function fold(char: string): string {
  return char.normalize("NFKC").toLowerCase();
}

/** 言葉を見出しか本文に含む意見だけを、もとの順のまま返す。言葉が空なら全件を返す */
export function filterOpinions<T extends { title: string; content: string }>(
  opinions: T[],
  query: string
): T[] {
  const needle = foldText(query);
  if (!needle) return opinions;
  return opinions.filter(({ title, content }) =>
    [title, content].some((text) => foldText(text).includes(needle))
  );
}

/** 言葉と一致した部分に下地を付けられるよう、文を分ける。つなげるともとの文に戻る */
export function splitByMatch(text: string, query: string): TextPart[] {
  const needle = foldText(query);
  if (!needle) return [{ text, isMatch: false }];

  const chars = toChars(text);
  const foldedChars = chars.map(fold);
  const folded = foldedChars.join("");
  // 「㈱」が「(株)」になるように、比べる形では文字数が変わることがあるので、
  // 比べる形の何文字目が、もとの何文字目にあたるかを持っておく
  const origins = foldedChars.flatMap((char, index) =>
    Array.from({ length: char.length }, () => index)
  );

  const matched = new Set<number>();
  let at = folded.indexOf(needle);
  while (at !== -1) {
    for (const index of origins.slice(at, at + needle.length)) {
      matched.add(index);
    }
    at = folded.indexOf(needle, at + needle.length);
  }

  const parts: TextPart[] = [];
  chars.forEach((char, index) => {
    const isMatch = matched.has(index);
    const last = parts.at(-1);
    if (last?.isMatch === isMatch) {
      last.text += char;
    } else {
      parts.push({ text: char, isMatch });
    }
  });
  return parts;
}

function foldText(text: string): string {
  return toChars(text).map(fold).join("");
}
