import { cn } from "@/lib/utils";
import { ChikatServiceLogo } from "./chikat-logo";
import { ServiceTag } from "./service-tag";

interface ServiceLogoRowProps {
  variant: "mitemite" | "kikasete";
  /** ロゴの高さ */
  logoClassName: string;
  className?: string;
}

/**
 * みてみて・きかせてのロゴと、その右に置くタグ。
 * スマホではタグを右端に、PC ではロゴのすぐ右に寄せる。幅が足りないときは、タグを折り返さずにロゴを縮める。
 */
export function ServiceLogoRow({
  variant,
  logoClassName,
  className,
}: ServiceLogoRowProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 md:justify-start md:gap-3",
        className
      )}
    >
      <ChikatServiceLogo
        variant={variant}
        className={cn("min-w-0 object-contain object-left", logoClassName)}
      />
      <ServiceTag variant={variant} />
    </div>
  );
}
