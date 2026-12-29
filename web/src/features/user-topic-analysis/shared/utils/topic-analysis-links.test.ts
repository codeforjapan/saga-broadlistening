import { MIN_PUBLIC_OPINIONS_FOR_DISPLAY } from "@mirai-gikai/shared/report-publication/auto-publish";
import { describe, expect, it } from "vitest";
import {
  policyInterviewTarget,
  themeInterviewTarget,
} from "@/features/interview-config/shared/types/interview-target";
import {
  getOpinionCountLink,
  getOpinionsLink,
  getTopicDetailLink,
} from "./topic-analysis-links";

describe("getTopicDetailLink", () => {
  it("施策に紐づく意見募集は施策配下のトピック詳細を指す", () => {
    expect(
      getTopicDetailLink(policyInterviewTarget("policy-1"), "topic-1")
    ).toBe("/bills/policy-1/topics/topic-1");
  });

  it("抽象テーマ型はテーマ配下のトピック詳細を指す", () => {
    expect(
      getTopicDetailLink(themeInterviewTarget("theme-slug"), "topic-1")
    ).toBe("/interviews/theme-slug/topics/topic-1");
  });
});

describe("getOpinionsLink", () => {
  it("施策に紐づく意見募集は施策配下の回答一覧を指す", () => {
    expect(getOpinionsLink(policyInterviewTarget("policy-1"))).toBe(
      "/bills/policy-1/opinions"
    );
  });

  it("抽象テーマ型はテーマ配下の回答一覧を指す", () => {
    expect(getOpinionsLink(themeInterviewTarget("theme-slug"))).toBe(
      "/interviews/theme-slug/opinions"
    );
  });
});

describe("getOpinionCountLink", () => {
  const target = policyInterviewTarget("policy-1");

  it("まとめが公開されていれば、公開意見の件数によらずまとめを指す", () => {
    expect(
      getOpinionCountLink({
        target,
        summaryHref: "/interviews/theme-slug/summary",
        publicOpinionCount: 0,
      })
    ).toBe("/interviews/theme-slug/summary");
  });

  it("まとめがなければ回答一覧を指す", () => {
    expect(
      getOpinionCountLink({
        target,
        summaryHref: null,
        publicOpinionCount: MIN_PUBLIC_OPINIONS_FOR_DISPLAY,
      })
    ).toBe("/bills/policy-1/opinions");
  });

  it("まとめがなく、回答一覧が空になる件数なら null", () => {
    expect(
      getOpinionCountLink({
        target,
        summaryHref: null,
        publicOpinionCount: MIN_PUBLIC_OPINIONS_FOR_DISPLAY - 1,
      })
    ).toBeNull();
  });
});
