// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { InterviewStepDialog } from "@/features/interview-session/client/components/interview-step-dialog";
import { InterviewPublicConsentStep } from "./interview-public-consent-step";

function renderStep(
  overrides: { error?: string | null; chatLogPublic?: boolean } = {}
) {
  const onSubmit = vi.fn();
  const onBack = vi.fn();
  const renderWith = (isSubmitting: boolean) => (
    <InterviewStepDialog open onOpenChange={vi.fn()}>
      <InterviewPublicConsentStep
        chatLogPublic={overrides.chatLogPublic ?? false}
        onBack={onBack}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        error={overrides.error}
      />
    </InterviewStepDialog>
  );
  const { rerender } = render(renderWith(false));
  return {
    onSubmit,
    onBack,
    startSubmitting: () => rerender(renderWith(true)),
  };
}

function noticeTexts() {
  const list = screen.getByRole("list", { name: "公開する場合のご注意" });
  return within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

describe("InterviewPublicConsentStep", () => {
  it("公開するかを聞き、あとから変更できることと公開されるものを伝える", () => {
    renderStep();

    expect(screen.getByText("STEP 3 / 3")).toBeInTheDocument();
    expect(
      screen.getByRole("dialog", {
        name: "あなたの声をみんなに公開しますか？",
        description: "公開・非公開は、あとから変更できます。",
      })
    ).toBeInTheDocument();
    expect(noticeTexts()).toEqual([
      "公開されるのは、あなたが確認した「声のまとめ」です。",
      "AIとの会話のやりとり（原文）は公開しません。",
      "個人が特定できる情報（名前、連絡先、住所など）は掲載しません。",
    ]);
  });

  it("会話ログを公開するテーマでは、原文も公開すると伝える", () => {
    renderStep({ chatLogPublic: true });

    expect(noticeTexts()).toEqual([
      "公開されるのは、あなたが確認した「声のまとめ」と、AIとの会話のやりとり（原文）です。",
      "個人が特定できる情報（名前、連絡先、住所など）は掲載しません。",
    ]);
  });

  it("公開なら onSubmit(true)、公開しないなら onSubmit(false)、戻るで onBack を呼ぶ", async () => {
    const user = userEvent.setup();
    const { onSubmit, onBack } = renderStep();

    await user.click(
      screen.getByRole("button", { name: "公開して声を届ける" })
    );
    expect(onSubmit).toHaveBeenCalledWith(true);

    await user.click(
      screen.getByRole("button", { name: "公開せずに声を届ける" })
    );
    expect(onSubmit).toHaveBeenCalledWith(false);

    await user.click(screen.getByRole("button", { name: "戻る" }));
    expect(onBack).toHaveBeenCalled();
  });

  it.each([
    ["公開して声を届ける", "公開せずに声を届ける"],
    ["公開せずに声を届ける", "公開して声を届ける"],
  ])("「%s」で送信中は、そのボタンに進み具合を出し、どの操作も受け付けない", async (chosen, other) => {
    const user = userEvent.setup();
    const { startSubmitting } = renderStep();

    await user.click(screen.getByRole("button", { name: chosen }));
    startSubmitting();

    expect(screen.getByRole("button", { name: "送信中..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: other })).toBeDisabled();
    expect(screen.getByRole("button", { name: "戻る" })).toBeDisabled();
  });

  it("提出に失敗したらエラーを出す", () => {
    renderStep({ error: "提出に失敗しました" });
    expect(screen.getByText("提出に失敗しました")).toBeInTheDocument();
  });
});
