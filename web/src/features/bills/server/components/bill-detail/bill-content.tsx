import type { Components } from "hast-util-to-jsx-runtime";
import { BarHeading } from "@/components/bar-heading";
import { parseMarkdown } from "@/lib/markdown";
import { cn } from "@/lib/utils";
import type { BillWithContent } from "../../../shared/types";
import { SectionDivider } from "./section-divider";

const CONTENT_CLASS = `
            markdown-content max-w-none text-body
            [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-4
            [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mb-2
            [&_p]:mb-4
            [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4
            [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4
            [&_li]:mb-4
            [&_a]:!underline [&_a]:!underline-offset-[3px]
            [&_a:hover]:opacity-70
            [&_blockquote]:border-l-4 [&_blockquote]:border-border
            [&_blockquote]:pl-4
            [&_pre]:bg-muted [&_pre]:p-4 [&_pre]:rounded [&_pre]:overflow-x-auto
            [&_code]:bg-muted [&_code]:px-1 [&_code]:rounded
            [&_section]:break-all
            [&_section>*:last-child]:mb-0
            [&_iframe.youtube-embed]:w-full [&_iframe.youtube-embed]:aspect-video [&_iframe.youtube-embed]:mb-4
            [&_iframe.youtube-embed]:rounded-lg [&_iframe.youtube-embed]:shadow-md
          `;

/** 節（h2 の下）を1つずつ白いカードに入れる */
const CARD_CLASS = `
            [&_h2]:text-[22px] [&_h2]:font-bold [&_h2]:mb-4
            [&_section]:bg-white [&_section]:px-4 [&_section]:py-8 [&_section]:rounded-md [&_section]:mb-9
            [&_section:has(>iframe)]:p-0
          `;

/** 節のあいだに線を引く。線は見出しの前に置くので、本文の先頭の1本だけ隠す */
const PLAIN_CLASS = "[&>hr:first-child]:hidden";

const PLAIN_COMPONENTS: Partial<Components> = {
  h2: ({ children }) => (
    <>
      <SectionDivider />
      <BarHeading className="mt-8 mb-3 text-xl leading-normal">
        {children}
      </BarHeading>
    </>
  ),
};

interface BillContentProps {
  bill: BillWithContent;
  /** plain: 白いページにそのまま置く（親施策ページ）。使い方のヒントは本文に差し込まない */
  variant?: "card" | "plain";
}

export async function BillContent({
  bill,
  variant = "card",
}: BillContentProps) {
  const markdownContent = bill.bill_content?.content;

  if (!markdownContent) {
    return null;
  }

  const isPlain = variant === "plain";
  const content = await parseMarkdown(
    markdownContent,
    isPlain ? { injectHints: false, components: PLAIN_COMPONENTS } : undefined
  );

  return (
    <div className={cn(CONTENT_CLASS, isPlain ? PLAIN_CLASS : CARD_CLASS)}>
      {content}
    </div>
  );
}
