// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { UserProfileForm } from "@/features/user-profile/client/hooks/use-user-profile-form";
import { EMPTY_USER_PROFILE_FORM_VALUES } from "@/features/user-profile/shared/constants/user-profile-options";
import type { InterviewReportViewData } from "../../shared/schemas";
import { InterviewSubmitDialog } from "./interview-submit-dialog";

// jsdom にないが、Radix の Select が開くときに呼ぶ
Element.prototype.scrollIntoView = vi.fn();

const report: InterviewReportViewData = {
  final_text: "共働きで、仕事と子育ての両立が難しいと感じています。",
};

function createProfileForm(): UserProfileForm {
  return {
    values: EMPTY_USER_PROFILE_FORM_VALUES,
    setValue: vi.fn(),
    isSaving: false,
    save: vi.fn(async () => {}),
  };
}

function renderDialog(
  overrides: { canRevise?: boolean; profileForm?: UserProfileForm } = {}
) {
  const onOpenChange = vi.fn();
  const onSubmit = vi.fn();
  const profileForm = overrides.profileForm ?? createProfileForm();
  const props = {
    onOpenChange,
    report,
    profileForm,
    canRevise: overrides.canRevise ?? true,
    chatLogPublic: false,
    onSubmit,
    isSubmitting: false,
  };
  const { rerender } = render(<InterviewSubmitDialog open {...props} />);
  const setOpen = (open: boolean) =>
    rerender(<InterviewSubmitDialog open={open} {...props} />);
  return { onOpenChange, onSubmit, profileForm, setOpen };
}

describe("InterviewSubmitDialog", () => {
  it("STEP 1 でまとめの文章を出す", () => {
    renderDialog();

    expect(screen.getByText("STEP 1 / 3")).toBeInTheDocument();
    expect(screen.getByText(report.final_text)).toBeInTheDocument();
  });

  it("「あと少しです！」は STEP 2 から出す", async () => {
    const user = userEvent.setup();
    renderDialog();
    expect(screen.queryByText("あと少しです！")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "この内容でOK" }));
    expect(screen.getByText("あと少しです！")).toBeInTheDocument();
  });

  it("「AIとの対話に戻る」でモーダルを閉じる", async () => {
    const user = userEvent.setup();
    const { onOpenChange } = renderDialog();

    await user.click(screen.getByRole("button", { name: "AIとの対話に戻る" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("締めの発話のあと（直せないとき）は「AIとの対話に戻る」を出さない", () => {
    renderDialog({ canRevise: false });

    expect(
      screen.queryByRole("button", { name: "AIとの対話に戻る" })
    ).not.toBeInTheDocument();
  });

  it("STEP 2 で4つの質問を順に出し、選んだ値を項目の名前と一緒に渡す", async () => {
    const user = userEvent.setup();
    const { profileForm } = renderDialog();
    await user.click(screen.getByRole("button", { name: "この内容でOK" }));

    const labels = [
      "年代",
      "性別",
      "住んでいるエリア（大まかに）",
      "CHIKAT以外で佐賀市に意見を届けたことがありますか？",
    ];
    const selects = screen.getAllByRole("combobox");
    expect(selects).toHaveLength(labels.length);
    for (const [index, label] of labels.entries()) {
      expect(screen.getByLabelText(label)).toBe(selects[index]);
    }

    selects[3].focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("option", { name: "ない" }));
    expect(profileForm.setValue).toHaveBeenCalledWith("priorSubmission", "no");
  });

  it("属性の保存中は選び直せない（画面と保存した値が食い違わないように）", async () => {
    const user = userEvent.setup();
    renderDialog({ profileForm: { ...createProfileForm(), isSaving: true } });

    await user.click(screen.getByRole("button", { name: /この内容でOK/ }));
    for (const select of screen.getAllByRole("combobox")) {
      expect(select).toBeDisabled();
    }
  });

  /** 保存が終わるときをテスト側で決められるフォーム */
  function createSlowProfileForm() {
    let finishSave = () => {};
    const save = () =>
      new Promise<void>((resolve) => {
        finishSave = resolve;
      });
    return {
      profileForm: { ...createProfileForm(), save },
      finishSave: () => act(async () => finishSave()),
    };
  }

  it("属性の保存中に戻って STEP 2 を開き直したら、前の保存が終わっても進まない", async () => {
    const user = userEvent.setup();
    const { profileForm, finishSave } = createSlowProfileForm();
    renderDialog({ profileForm });

    await user.click(screen.getByRole("button", { name: /この内容でOK/ }));
    await user.click(screen.getByRole("button", { name: /^次へ/ }));
    await user.click(screen.getByRole("button", { name: "戻る" }));
    await user.click(screen.getByRole("button", { name: /この内容でOK/ }));
    await finishSave();

    expect(screen.getByText("STEP 2 / 3")).toBeInTheDocument();
  });

  it("属性の保存中に閉じたら、保存が終わっても STEP 3 に進まない", async () => {
    const user = userEvent.setup();
    const { profileForm, finishSave } = createSlowProfileForm();
    const { setOpen } = renderDialog({ profileForm });

    await user.click(screen.getByRole("button", { name: /この内容でOK/ }));
    await user.click(screen.getByRole("button", { name: /^次へ/ }));
    await user.keyboard("{Escape}");
    setOpen(false);
    await finishSave();

    setOpen(true);
    expect(screen.getByText("STEP 1 / 3")).toBeInTheDocument();
  });

  it("「次へ」で属性を保存して STEP 3 に進み、公開を選んで提出できる", async () => {
    const user = userEvent.setup();
    const { onSubmit, profileForm } = renderDialog();

    await user.click(screen.getByRole("button", { name: /この内容でOK/ }));
    expect(screen.getByText("STEP 2 / 3")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^次へ/ }));
    expect(profileForm.save).toHaveBeenCalled();
    expect(screen.getByText("STEP 3 / 3")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /公開を許可して提出する/ })
    );
    expect(onSubmit).toHaveBeenCalledWith(true);
  });

  it("「スキップ」は属性を保存せずに STEP 3 に進む", async () => {
    const user = userEvent.setup();
    const { profileForm } = renderDialog();

    await user.click(screen.getByRole("button", { name: /この内容でOK/ }));
    await user.click(screen.getByRole("button", { name: "スキップ" }));

    expect(profileForm.save).not.toHaveBeenCalled();
    expect(screen.getByText("STEP 3 / 3")).toBeInTheDocument();
  });

  it("「戻る」で前のステップに戻れる", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: /この内容でOK/ }));
    await user.click(screen.getByRole("button", { name: "スキップ" }));
    await user.click(screen.getByRole("button", { name: "戻る" }));
    expect(screen.getByText("STEP 2 / 3")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "戻る" }));
    expect(screen.getByText("STEP 1 / 3")).toBeInTheDocument();
  });
});
