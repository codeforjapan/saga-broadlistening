import { cn } from "@/lib/utils";

interface PersonAvatarProps {
  className?: string;
}

/**
 * 回答者アバター（Figma の人物シルエット）。
 * lucide に同等のアイコンが無いため、デザインの「頭と肩を円でクリップ」した
 * シルエットをカスタムコンポーネントとして実装する（lucide 必須ルールの合意済み例外）。
 *
 * Epic #54 で賛否（期待/懸念）が廃止されたため、配色は単一。
 */
export function PersonAvatar({ className }: PersonAvatarProps) {
  return (
    <span
      className={cn(
        "flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-100",
        className
      )}
    >
      <svg
        viewBox="0 0 46 46"
        className="size-full fill-emerald-400"
        aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* 頭 */}
        <circle cx="23" cy="19.7" r="7.8" />
        {/* 肩（下部は円マスク＝overflow-hidden で切れる） */}
        <ellipse cx="23" cy="42.5" rx="15.3" ry="11.5" />
      </svg>
    </span>
  );
}
