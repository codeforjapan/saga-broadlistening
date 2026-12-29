// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PublicSettingToggle } from "./public-setting-toggle";

type Save = ComponentProps<typeof PublicSettingToggle>["save"];

function renderToggle({
  initialIsPublic,
  save = vi.fn<Save>().mockResolvedValue({ success: true }),
  chatLogPublic = false,
  voiceLabelId,
}: {
  initialIsPublic: boolean;
  save?: Save;
  chatLogPublic?: boolean;
  voiceLabelId?: string;
}) {
  const refresh = vi.fn();
  const router: AppRouterInstance = {
    back() {},
    forward() {},
    refresh,
    push() {},
    replace() {},
    prefetch() {},
  };
  const toggle = (serverIsPublic: boolean) => (
    <AppRouterContext.Provider value={router}>
      <PublicSettingToggle
        initialIsPublic={serverIsPublic}
        chatLogPublic={chatLogPublic}
        voiceLabelId={voiceLabelId}
        save={save}
      />
    </AppRouterContext.Provider>
  );
  const { rerender } = render(toggle(initialIsPublic));
  return {
    user: userEvent.setup(),
    save,
    refresh,
    /** 再取得で、サーバーの設定が届いた状態にする */
    receive: (serverIsPublic: boolean) => rerender(toggle(serverIsPublic)),
  };
}

const publicRadio = () => screen.getByRole("radio", { name: "公開" });
const privateRadio = () => screen.getByRole("radio", { name: "非公開" });
const waitForClose = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

describe("PublicSettingToggle", () => {
  afterEach(() => vi.restoreAllMocks());

  it("送信したときの設定を選んだ状態で出す", () => {
    renderToggle({ initialIsPublic: false });

    expect(screen.getByRole("group", { name: "公開設定" })).toBeInTheDocument();
    expect(publicRadio()).not.toBeChecked();
    expect(privateRadio()).toBeChecked();
  });

  it("公開から非公開へ: 確認して確定すると、保存して選択を変える", async () => {
    const { user, save, refresh } = renderToggle({ initialIsPublic: true });

    await user.click(privateRadio());
    expect(
      screen.getByRole("dialog", { name: "非公開に切り替えますか？" })
    ).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "非公開にする" }));
    await waitForClose();
    expect(save).toHaveBeenCalledExactlyOnceWith(false, false);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(privateRadio()).toBeChecked();
    await waitFor(() => expect(privateRadio()).toHaveFocus());
  });

  it("別のタブで変えた設定が再取得で届いたら、選択に反映する", async () => {
    const { user, receive } = renderToggle({ initialIsPublic: false });

    receive(true);
    expect(publicRadio()).toBeChecked();

    // 自分で変えたあとに同じ値が届いても、選択は変わらない
    await user.click(privateRadio());
    await user.click(screen.getByRole("button", { name: "非公開にする" }));
    await waitForClose();
    receive(false);
    expect(privateRadio()).toBeChecked();
  });

  it("どの声の公開設定かを、グループの名前に入れられる", () => {
    render(<time id="sent-at">2026年11月19日 10:25</time>);
    renderToggle({ initialIsPublic: true, voiceLabelId: "sent-at" });

    expect(
      screen.getByRole("group", { name: "公開設定 2026年11月19日 10:25" })
    ).toBeInTheDocument();
  });

  it("非公開から公開へ: 公開するときの注意を出してから保存する", async () => {
    const { user, save } = renderToggle({ initialIsPublic: false });

    await user.click(publicRadio());
    expect(
      screen.getByRole("dialog", { name: "公開に切り替えますか？" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("AIとの会話のやりとり（原文）は公開しません。")
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "公開にする" }));
    await waitForClose();
    expect(save).toHaveBeenCalledExactlyOnceWith(true, true);
    expect(publicRadio()).toBeChecked();
  });

  it("会話ログを公開するテーマでは、原文も公開すると伝える", async () => {
    const { user } = renderToggle({
      initialIsPublic: false,
      chatLogPublic: true,
    });

    await user.click(publicRadio());
    expect(screen.getByText(/やりとり（原文）です。/)).toBeInTheDocument();
  });

  it("戻るを押したら、保存せず元の選択のままにする", async () => {
    const { user, save } = renderToggle({ initialIsPublic: true });

    await user.click(privateRadio());
    await user.click(screen.getByRole("button", { name: "公開のまま戻る" }));
    await waitForClose();

    expect(save).not.toHaveBeenCalled();
    expect(publicRadio()).toBeChecked();
    await waitFor(() => expect(publicRadio()).toHaveFocus());
  });

  it.each([
    ["断られた", () => Promise.resolve({ success: false })],
    ["通信に失敗した", () => Promise.reject(new Error("Failed to fetch"))],
  ])("保存を%sら、元の選択のまま知らせ、次に選ぶと知らせを消す", async (_, result) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user, refresh } = renderToggle({
      initialIsPublic: true,
      save: vi.fn(result),
    });

    await user.click(privateRadio());
    await user.click(screen.getByRole("button", { name: "非公開にする" }));
    await waitForClose();

    expect(publicRadio()).toBeChecked();
    expect(refresh).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "公開設定を変更できませんでした。もう一度お試しください。"
    );
    await waitFor(() => expect(publicRadio()).toHaveFocus());
    expect(publicRadio()).toHaveAccessibleDescription(
      "公開設定を変更できませんでした。もう一度お試しください。"
    );

    await user.click(privateRadio());
    expect(screen.queryByText(/変更できませんでした/)).not.toBeInTheDocument();
  });

  it("保存中は確定も戻るも受け付けず、Esc でも閉じない", async () => {
    let finish: (result: { success: boolean }) => void = () => {};
    const { user } = renderToggle({
      initialIsPublic: true,
      save: vi.fn(
        () =>
          new Promise<{ success: boolean }>((resolve) => {
            finish = resolve;
          })
      ),
    });

    await user.click(privateRadio());
    await user.click(screen.getByRole("button", { name: "非公開にする" }));
    expect(screen.getByRole("button", { name: "変更中..." })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "公開のまま戻る" })
    ).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    finish({ success: true });
    await waitForClose();
    expect(privateRadio()).toBeChecked();
  });

  it("保存後、モーダルが消えきる前にもう一度押しても、設定を元に戻さない", async () => {
    // 閉じるアニメーションのあいだ、Radix はモーダルを残す。jsdom でも同じ状態にする
    const style = document.createElement("style");
    style.textContent =
      "[data-state=open]{animation-name:enter}[data-state=closed]{animation-name:exit}";
    document.head.append(style);
    try {
      const { user, save } = renderToggle({ initialIsPublic: true });

      await user.click(privateRadio());
      await user.click(screen.getByRole("button", { name: "非公開にする" }));
      const closing = await screen.findByRole("button", {
        name: "非公開にする",
      });
      expect(screen.getByRole("dialog")).toHaveAttribute(
        "data-state",
        "closed"
      );
      await user.click(closing);

      expect(save).toHaveBeenCalledExactlyOnceWith(false, false);
    } finally {
      style.remove();
    }
  });
});
