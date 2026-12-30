import "server-only";

import { Container } from "@/components/layouts/container";
import { LongPressHint } from "../../../client/components/bill-detail/long-press-section";
import { DifficultyHint } from "./difficulty-info-card";

/** 親施策ページの使い方のヒント。ほかの施策ページでは本文の途中に1つずつ入る */
export function PolicyHintsCard() {
  return (
    <section aria-label="使い方のヒント" className="bg-secondary">
      <Container>
        {/* イラストの下端をここで切る。PC は文が2行に減るので、上端が切れないよう余白を足す */}
        <div className="overflow-hidden pt-10 pb-6 pc:pt-14">
          <LongPressHint />
        </div>
        <div className="pt-4 pb-7">
          <DifficultyHint />
        </div>
      </Container>
    </section>
  );
}
