import type { BrandThemes, Theme } from "./theme-types";
import { FONT_FAMILIES } from "./typography";

/**
 * 自治体ごとのテーマの値。fork 先はこのファイルを書き換える。
 *
 * - `default`：施策紹介などサイト全体の土台。すべての値を書く
 * - `interview`：AIインタビューの画面。
 *   `default` と変える値だけを書き、書かなかった値は `default` の値になる
 *
 * 仕組みは theme-types.ts を参照。
 */

const NOTO_SANS_JP = FONT_FAMILIES.sans;
const ZEN_MARU_GOTHIC = `'Zen Maru Gothic HwKana', var(--font-zen-maru-gothic), ${NOTO_SANS_JP}`;

/**
 * `primary-foreground` が `base-ink` である点が最重要。`sky-400` は対白 2.0:1 しかなく、
 * 白文字を載せると WCAG AA を満たさないため、有彩色の面に載せる文字は黒で統一する（D-13）。
 */
const DEFAULT_THEME: Theme = {
  colors: {
    background: "base-white",
    foreground: "base-ink",
    card: "base-white",
    "card-foreground": "base-ink",
    popover: "base-white",
    "popover-foreground": "base-ink",
    primary: "sky-400",
    "primary-foreground": "base-ink",
    "primary-accent": "sky-800",
    secondary: "sky-50",
    "secondary-foreground": "base-ink",
    muted: "base-surface",
    "muted-foreground": "base-ink-muted",
    accent: "lavender-300",
    "accent-foreground": "base-ink",
    destructive: "system-destructive",
    "destructive-foreground": "base-white",
    success: "system-success",
    warning: "system-warning",
    border: "base-surface",
    input: "base-ink-muted",
    ring: "sky-700",
    decor: "sky-400",
  },
  headingFont: ZEN_MARU_GOTHIC,
  pageBackground: "var(--color-base-surface)",
};

export const BRAND_THEMES = {
  default: DEFAULT_THEME,
  /**
   * #00B98D（emerald-400）は対白 2.5:1 のため、飾り（decor）など面専用にする。
   * 白文字を載せるボタン面は emerald-600、文字・リンクは emerald-700 を使う。
   */
  interview: {
    colors: {
      primary: "emerald-600",
      "primary-foreground": "base-white",
      "primary-accent": "emerald-700",
      secondary: "emerald-50",
      border: "emerald-line",
      ring: "emerald-700",
      decor: "emerald-400",
    },
    headingFont: NOTO_SANS_JP,
    pageBackground:
      "linear-gradient(180deg, var(--color-emerald-100) 0, var(--color-emerald-50) 360px, var(--color-base-white) 1200px)",
  },
} as const satisfies BrandThemes;
