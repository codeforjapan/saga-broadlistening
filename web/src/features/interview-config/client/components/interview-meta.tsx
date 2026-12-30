import { Clock, User } from "lucide-react";

interface InterviewMetaProps {
  durationLabel: string | null;
  participantLabel: string | null;
}

/** インタビューの所要時間・参加人数の行。テーマ一覧のカードときかせてボックスで共通 */
export function InterviewMeta({
  durationLabel,
  participantLabel,
}: InterviewMetaProps) {
  if (!durationLabel && !participantLabel) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {durationLabel && (
        <span className="flex items-center gap-1">
          <Clock className="size-3.5" aria-hidden="true" />
          {durationLabel}
        </span>
      )}
      {participantLabel && (
        <span className="flex items-center gap-1">
          <User className="size-3.5" aria-hidden="true" />
          {participantLabel}
        </span>
      )}
    </div>
  );
}
