import { SITE_NAME } from "@mirai-gikai/branding/site";
import Image from "next/image";
import { cn } from "@/lib/utils";

/** 「CHIKAT みてみて」「CHIKAT きかせて」ロゴSVG（どちらも同じ寸法） */
const SERVICE_LOGOS = {
  mitemite: { src: "/icons/chikat-mitemite.svg", label: "みてみて" },
  kikasete: { src: "/icons/chikat-kikasete.svg", label: "きかせて" },
} as const;

const LOGO_WIDTH = 641;
const LOGO_HEIGHT = 151;

interface ChikatServiceLogoProps {
  variant: keyof typeof SERVICE_LOGOS;
  /** ロゴ名に続けて読み上げる補足。「CHIKAT きかせて（補足）」になる */
  note?: string;
  /** 高さか幅のどちらかを className で指定する（もう一方は縦横比から決まる） */
  className?: string;
}

/** 「みてみて」「きかせて」のロゴ。文字列の代わりに読み上げられるよう alt にロゴ名を入れる */
export function ChikatServiceLogo({
  variant,
  note,
  className,
}: ChikatServiceLogoProps) {
  const logo = SERVICE_LOGOS[variant];
  const name = `${SITE_NAME} ${logo.label}`;
  return (
    <Image
      src={logo.src}
      alt={note ? `${name}（${note}）` : name}
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      className={cn("w-auto", className)}
    />
  );
}
