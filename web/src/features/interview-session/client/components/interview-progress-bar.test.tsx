// @vitest-environment jsdom
import { SITE_NAME } from "@mirai-gikai/branding/site";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { INTERVIEW_STAGE_LABELS } from "../../shared/utils/calc-interview-progress";
import { InterviewProgressBar } from "./interview-progress-bar";

afterEach(cleanup);

describe("InterviewProgressBar", () => {
  it.each(
    Object.values(INTERVIEW_STAGE_LABELS)
  )("段階の名前「%s」を、ロゴの代替テキストで伝える", (stageLabel) => {
    render(<InterviewProgressBar percentage={40} stageLabel={stageLabel} />);

    expect(
      screen.getByRole("img", {
        name: `${SITE_NAME} きかせて（${stageLabel}）`,
      })
    ).toBeTruthy();
    // 画面の文字としては出さない
    expect(screen.queryByText(stageLabel)).toBeNull();
  });

  it.each([
    { percentage: 0, shown: "4" },
    { percentage: 2, shown: "4" },
    { percentage: 16, shown: "16" },
    { percentage: 100, shown: "100" },
  ])("$percentage% のとき、バーを $shown% にする", ({ percentage, shown }) => {
    render(
      <InterviewProgressBar
        percentage={percentage}
        stageLabel={INTERVIEW_STAGE_LABELS.intro}
      />
    );

    expect(
      screen
        .getByRole("progressbar", { name: "進み具合" })
        .getAttribute("aria-valuenow")
    ).toBe(shown);
  });
});
