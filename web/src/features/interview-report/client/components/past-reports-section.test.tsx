// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RUBY_TARGET_SELECTOR } from "@/lib/rubyful/initializer";
import { PastReportsSection } from "./past-reports-section";

describe("PastReportsSection", () => {
  it("自分の回答の中身を、ふりがなの変換の対象にしない", () => {
    render(
      <main>
        <PastReportsSection
          reports={[
            {
              id: "report-1",
              role_title: "会社員",
              summary: "非公開で送った声",
              created_at: "2026-12-01T00:00:00Z",
            },
          ]}
        />
      </main>
    );

    const texts = [...document.querySelectorAll(RUBY_TARGET_SELECTOR)].map(
      (element) => element.textContent
    );

    expect(texts).toEqual(["自分の回答"]);
  });
});
