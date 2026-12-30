/**
 * ページレイアウトに関するユーティリティ
 */

/** ページごとのレイアウト設定 */
export type PageLayout = {
  /** ヘッダーを出す */
  showHeader: boolean;
  /** ヘッダーに難易度切り替え（説明をもっと詳しく）を出す */
  showDifficultySelector: boolean;
  /** チャットサイドバー用のオフセットレイアウト（右に常設チャット）を使う */
  chatSidebar: boolean;
  /** 帯状の背景を画面幅いっぱいに敷く（幅の上限と影を外す） */
  fullBleed: boolean;
  /** 中央の白い面を、ほかのページの 700px でなく 720px にする */
  wide: boolean;
};

const DEFAULT_LAYOUT: PageLayout = {
  showHeader: true,
  showDifficultySelector: false,
  chatSidebar: false,
  fullBleed: false,
  wide: false,
};

/**
 * パスからページのレイアウト設定を決める。
 *
 * - TOP（Epic #162 のテーマカード型）: 全幅。ヘッダーとチャットは置かない（冒頭はカルーセル）
 * - 施策詳細（/bills/[id]、サブパスは除く）: 右に常設チャットを置くオフセットレイアウト
 * - 意見の詳細と送信完了（/report/[id]、/report/[id]/complete）、みんなの声のまとめ
 *   （/interviews/[slug]/summary）、トピック詳細（/interviews/[slug]/topics/[topicId]、
 *   /bills/[id]/topics/[topicId]）: 中央の面を 720px にする
 */
export function getPageLayout(pathname: string): PageLayout {
  if (pathname === "/") {
    return {
      ...DEFAULT_LAYOUT,
      showHeader: false,
      fullBleed: true,
    };
  }
  if (/\/bills\/[^/]+$/.test(pathname)) {
    return {
      ...DEFAULT_LAYOUT,
      showDifficultySelector: true,
      chatSidebar: true,
    };
  }
  if (
    /^\/report\/[^/]+(\/complete)?$/.test(pathname) ||
    /^\/interviews\/[^/]+\/summary$/.test(pathname) ||
    /^\/(interviews|bills)\/[^/]+\/topics\/[^/]+$/.test(pathname)
  ) {
    return { ...DEFAULT_LAYOUT, wide: true };
  }
  return DEFAULT_LAYOUT;
}

/** インタビューチャットページかどうかを判定 */
export function isInterviewPage(pathname: string): boolean {
  // /bills/[id]/interview/chat または /interviews/[slug]/chat
  return (
    /\/bills\/[^/]+\/interview\/chat$/.test(pathname) ||
    /^\/interviews\/[^/]+\/chat$/.test(pathname)
  );
}

/** インタビューセクション（LP・チャット含む）かどうかを判定 */
export function isInterviewSection(pathname: string): boolean {
  // /bills/[id]/interview 以下すべて、およびテーマ単独の /interviews/[slug] 以下すべて。
  // テーマ一覧ページ（/interviews）自体は通常のページなので含めない。
  return (
    /\/bills\/[^/]+\/interview(\/|$)/.test(pathname) ||
    /^\/interviews\/[^/]+(\/|$)/.test(pathname)
  );
}
