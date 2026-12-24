"use client";

import { COPYRIGHT_TEXT, SITE_NAME } from "@mirai-gikai/branding/site";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoImageProps } from "@/lib/logo";
import { isInterviewPage } from "@/lib/page-layout-utils";
import { routes } from "@/lib/routes";
import { footerLinks } from "./footer.config";

export function Footer() {
  const pathname = usePathname();

  if (isInterviewPage(pathname)) {
    return null;
  }

  return (
    <footer className="bg-background text-foreground">
      {/* 施策ページでは画面の下に AIチャットの入力欄が固定されるので、隠れないだけの余白を下に残す */}
      <div className="mx-auto flex w-full max-w-[500px] flex-col items-center px-4 pt-8 pb-20 text-center">
        <FooterLogo />
        <FooterLinks />
        <FooterNotes />
      </div>
    </footer>
  );
}

function FooterLogo() {
  return (
    <Link
      href={routes.home()}
      aria-label={`${SITE_NAME} トップページ`}
      className="mb-2"
    >
      <Image alt={SITE_NAME} {...logoImageProps("full", 64)} />
    </Link>
  );
}

function FooterLinks() {
  return (
    <nav aria-label="フッター" className="mb-2">
      <ul className="flex flex-wrap justify-center gap-x-1.5 text-[11px] font-bold">
        {footerLinks.map((link, index) => (
          <li key={link.href} className="flex items-center gap-1.5">
            <Link
              href={link.href as Route}
              className="py-1 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {link.label}
            </Link>
            {index < footerLinks.length - 1 && (
              <span aria-hidden="true" className="text-muted-foreground">
                |
              </span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function FooterNotes() {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[11px] leading-[1.7] text-muted-foreground">
        これは政党チームみらいが運営しているものではありません
        {/* リンクの途中で折り返さないよう、かっこの中をひとまとまりにする */}
        <span className="inline-block">
          （本家「
          <a
            href="https://gikai.team-mir.ai/"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            みらい議会
          </a>
          」）
        </span>
      </p>
      <p className="text-[10px]">{COPYRIGHT_TEXT}</p>
    </div>
  );
}
