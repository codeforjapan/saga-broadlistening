import "server-only";

import { parseAiConfig } from "@mirai-gikai/shared/ai/config";
import { resolveDefaultPublicChatModel } from "@mirai-gikai/shared/ai/public-chat-settings";
import { getPublicChatSettings } from "@mirai-gikai/shared/ai/public-chat-settings-repository";

/** 公開チャット設定と、未設定時に使われる既定モデルを読む。認可は呼び出し側で行う */
export async function loadPublicChatSettings() {
  const settings = await getPublicChatSettings();
  const defaultModel = resolveDefaultPublicChatModel(
    parseAiConfig(process.env)
  );
  return { settings, defaultModel };
}
