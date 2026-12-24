import { describe, expect, it } from "vitest";
import { routes } from "@/lib/routes";
import { footerLinks } from "./footer.config";

describe("footer.config", () => {
  it("TOP・利用規約・プライバシーポリシー・開発者向けの順に内部ルートを並べる", () => {
    expect(footerLinks.map((link) => link.href)).toEqual([
      routes.home(),
      routes.terms(),
      routes.privacy(),
      routes.developers(),
    ]);
  });
});
