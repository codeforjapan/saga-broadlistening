import { cn } from "@/lib/utils";

/** 色は置き場所のテーマによらず、みてみては既定の青、きかせては緑にする */
const SERVICE_TAGS = {
  mitemite: { label: "市の取組を知る", themeClass: "theme-default" },
  kikasete: { label: "意見を伝える", themeClass: "theme-interview" },
} as const;

interface ServiceTagProps {
  variant: keyof typeof SERVICE_TAGS;
}

/** みてみて・きかせてのロゴの右に置くタグ */
export function ServiceTag({ variant }: ServiceTagProps) {
  const tag = SERVICE_TAGS[variant];
  return (
    <span
      className={cn(
        "shrink-0 rounded-full border border-decor px-2.5 py-0.5 text-xs font-bold text-primary-accent",
        tag.themeClass
      )}
    >
      {tag.label}
    </span>
  );
}
