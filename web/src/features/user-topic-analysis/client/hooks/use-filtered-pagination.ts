"use client";

import { useState } from "react";

/**
 * 意見一覧・回答一覧で共通の「段階表示」状態を管理するフック。
 *
 * Epic #54 で回答者カテゴリ・賛否が廃止され、フィルタ軸が無くなったため
 * 絞り込みの責務は持たない（ファイル名の改名は Epic #8 完了後のフォローアップ）。
 */
export function useFilteredPagination<T>(
  items: T[],
  initialVisible: number,
  loadStep: number
) {
  const [visibleCount, setVisibleCount] = useState(initialVisible);

  const loadMore = () => {
    setVisibleCount((count) => count + loadStep);
  };

  const visible = items.slice(0, visibleCount);
  const remaining = items.length - visible.length;

  return { visible, remaining, loadMore };
}
