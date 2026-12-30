"use client";

import { ChikatServiceLogo } from "@/components/chikat-logo";
import { Progress } from "@/components/ui/progress";
import type { InterviewStageLabel } from "../../shared/utils/calc-interview-progress";

/** はじまりから見せるバーの長さ（%）。0% でも、始まったことが分かるよう少しだけ進めておく（#337） */
const MIN_BAR_PERCENTAGE = 4;

interface InterviewProgressBarProps {
  percentage: number;
  stageLabel: InterviewStageLabel;
}

/**
 * きかせてのロゴと進捗バー。段階の名前は画面には出さず、ロゴの代替テキストで伝える（#337）。
 * 残り時間や残りの問数は出さない（#273）
 */
export function InterviewProgressBar({
  percentage,
  stageLabel,
}: InterviewProgressBarProps) {
  return (
    <div>
      <ChikatServiceLogo
        variant="kikasete"
        note={stageLabel}
        className="mb-2 h-6 md:mb-2.5 md:h-7"
      />
      <Progress
        value={Math.max(MIN_BAR_PERCENTAGE, percentage)}
        aria-label="進み具合"
        className="h-1.5 rounded-full bg-border md:h-[7px] [&>[data-slot=progress-indicator]]:bg-decor"
      />
    </div>
  );
}
