import { z } from "zod";

export const MAX_MODERATION_CHUNK_SIZE = 100;

/** モデレーション採点 1 回分の対象（1〜100 件の回答 ID） */
export const moderationChunkSchema = z
  .array(z.string().min(1))
  .min(1, "reportIds must be a non-empty array of strings")
  .max(
    MAX_MODERATION_CHUNK_SIZE,
    `reportIds must not exceed ${MAX_MODERATION_CHUNK_SIZE} items`
  );
