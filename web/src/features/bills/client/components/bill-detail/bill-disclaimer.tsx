import { BarHeading } from "@/components/bar-heading";

const HEADING_CLASS = "text-xs text-foreground";
const BODY_CLASS = "text-xs leading-[1.8] text-muted-foreground";

export function BillDisclaimer() {
  return (
    <div className="space-y-4 border-t border-foreground pt-6 pb-10">
      {/* データの出典について */}
      <div className="space-y-2">
        <BarHeading as="h3" className={HEADING_CLASS}>
          掲載コンテンツについて
        </BarHeading>
        <p className={BODY_CLASS}>
          掲載されている施策情報は、佐賀市が公開している情報を基に、AIを活用しながら掲載情報を整理したものです。
        </p>
      </div>

      {/* 掲載コンテンツについての免責事項 */}
      <div className="space-y-2">
        <BarHeading as="h3" className={HEADING_CLASS}>
          免責事項
        </BarHeading>
        <p className={BODY_CLASS}>
          本サイトで公開する情報は、可能な限り正確かつ最新の情報を反映するよう努めていますが、その正確性・完全性・即時性について保証するものではありません。また、AIチャットは不正確または誤解を招く回答を生成する可能性があります。制度や手続きの正確な情報については、市の公式ホームページをご確認いただくか、担当窓口までお問い合わせください。
        </p>
      </div>
    </div>
  );
}
