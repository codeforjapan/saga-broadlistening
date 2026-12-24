import { z } from "zod";

/** 取り消せない操作のツールで、誤呼び出しを防ぐための確認フラグ。 */
export const confirmSchema = z
  .literal(true)
  .describe(
    "取り消せない操作であることを確認した場合のみ true を指定する。省略や false ではエラーになる。"
  );
