interface InterviewSummaryProps {
  /** まとめの文章。このまま提出する意見（opinions.final_text）になる */
  text: string;
}

/** まとめの中身（STEP 1 の本文）。1つの文章だけを枠に入れて見せる */
export function InterviewSummary({ text }: InterviewSummaryProps) {
  return (
    <p className="whitespace-pre-wrap break-words rounded-2xl border-2 border-decor px-4 py-3.5 text-base leading-[1.9] md:px-5 md:py-4.5 md:text-[17px]">
      {text}
    </p>
  );
}
