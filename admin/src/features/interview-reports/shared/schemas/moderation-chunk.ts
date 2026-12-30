import { z } from "zod";

export const MAX_MODERATION_CHUNK_SIZE = 100;

const NOT_STRING_ARRAY = "reportIds must be a non-empty array of strings";

/**
 * モデレーション採点 1 回分の対象（1〜100 件の回答 ID）。
 * API Route の入力契約（文字列の配列、1〜100 件）に合わせる。
 */
export const moderationChunkSchema = z
  .array(z.string({ message: NOT_STRING_ARRAY }), { message: NOT_STRING_ARRAY })
  .min(1, NOT_STRING_ARRAY)
  .max(
    MAX_MODERATION_CHUNK_SIZE,
    `reportIds must not exceed ${MAX_MODERATION_CHUNK_SIZE} items`
  );
