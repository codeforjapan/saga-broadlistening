/**
 * サイト共通のブランド定数（web / admin 共用）。
 * 値は brand.config.ts で設定する。
 */
import { BRAND_CONFIG } from "./brand.config";

export const SITE_NAME = BRAND_CONFIG.siteName;

/** シェア文言などに使うハッシュタグ（先頭の # は含めない） */
export const SITE_HASHTAG = BRAND_CONFIG.hashtag;

/** コピーライト表記（フッター等で共通利用） */
export const COPYRIGHT_TEXT = BRAND_CONFIG.copyright;

/** テーマごとのまとめ（AIが意見を整理したもの）の呼び名。見出しで2行に分けるとき */
export const VOICE_SUMMARY_NAME = BRAND_CONFIG.voiceSummaryName;

/** テーマごとのまとめの呼び名（例: 「みんなの声 まとめ」） */
export const VOICE_SUMMARY_LABEL = `${VOICE_SUMMARY_NAME.main} ${VOICE_SUMMARY_NAME.sub}`;
