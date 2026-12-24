import { routes } from "@/lib/routes";

export type FooterLink = {
  label: string;
  href: string;
};

/** フッターに1行で並べるリンク */
export const footerLinks: FooterLink[] = [
  {
    label: "TOP",
    href: routes.home(),
  },
  {
    label: "利用規約",
    href: routes.terms(),
  },
  {
    label: "プライバシーポリシー",
    href: routes.privacy(),
  },
  {
    label: "開発者向け",
    href: routes.developers(),
  },
];
