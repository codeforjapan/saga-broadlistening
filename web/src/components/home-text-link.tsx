import { SITE_NAME } from "@mirai-gikai/branding/site";
import type { Route } from "next";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

/** ページのいちばん下に置く「CHIKATトップに戻る」の文字リンク */
export function HomeTextLink({ className }: { className?: string }) {
  return (
    <Link
      href={routes.home() as Route}
      className={cn(
        "flex h-11 items-center px-2 text-[15px] font-bold text-primary-accent underline underline-offset-4",
        className
      )}
    >
      {SITE_NAME}トップに戻る
    </Link>
  );
}
