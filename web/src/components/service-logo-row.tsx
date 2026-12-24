import { cn } from "@/lib/utils";
import { ChikatServiceLogo } from "./chikat-logo";
import { ServiceTag } from "./service-tag";

interface ServiceLogoRowProps {
  variant: "mitemite" | "kikasete";
  /** ロゴの高さ */
  logoClassName: string;
}

/**
 * みてみて・きかせてのロゴと、その右に置くタグ。
 * スマホではタグを右端に寄せる。幅が足りないときは、タグを折り返さずにロゴを縮める。
 */
export function ServiceLogoRow({
  variant,
  logoClassName,
}: ServiceLogoRowProps) {
  return (
    <div className="flex items-center justify-between gap-2 md:justify-start md:gap-3">
      <ChikatServiceLogo
        variant={variant}
        className={cn("min-w-0 object-contain object-left", logoClassName)}
      />
      <ServiceTag variant={variant} />
    </div>
  );
}
