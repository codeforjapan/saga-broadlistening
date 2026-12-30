"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PublicSettingToggle } from "@/features/interview-report/client/components/public-setting-toggle";
import { InterviewSubmitDialog } from "@/features/interview-session/client/components/interview-submit-dialog";
import type { UserProfileForm } from "@/features/user-profile/client/hooks/use-user-profile-form";
import { EMPTY_USER_PROFILE_FORM_VALUES } from "@/features/user-profile/shared/constants/user-profile-options";
import { ComponentShowcase } from "../../../_components/component-showcase";
import { PreviewSection } from "../../../_components/preview-section";
import { mockInterviewReport } from "../../../_lib/mock-data";

export default function PublicConsentModalPreview() {
  const [openConsent, setOpenConsent] = useState(false);
  const [profileValues, setProfileValues] = useState(
    EMPTY_USER_PROFILE_FORM_VALUES
  );
  // 表示確認用なので保存はしない
  const profileForm: UserProfileForm = {
    values: profileValues,
    setValue: (name, value) =>
      setProfileValues((current) => ({ ...current, [name]: value })),
    isSaving: false,
    save: async () => {},
  };

  return (
    <>
      <h1 className="text-3xl font-bold text-foreground mb-8">
        公開設定モーダル
      </h1>

      <ComponentShowcase
        title="InterviewSubmitDialog"
        description="まとめの確認（STEP 1）・属性の質問（STEP 2）・公開設定（STEP 3）のモーダル"
      >
        <PreviewSection label="通常表示">
          <Button onClick={() => setOpenConsent(true)}>モーダルを開く</Button>
          <InterviewSubmitDialog
            open={openConsent}
            onOpenChange={setOpenConsent}
            report={mockInterviewReport}
            profileForm={profileForm}
            canRevise
            chatLogPublic={false}
            onSubmit={() => setOpenConsent(false)}
            isSubmitting={false}
          />
        </PreviewSection>
      </ComponentShowcase>

      <ComponentShowcase
        title="PublicSettingToggle"
        description="公開・非公開の切り替え。選んでいないほうを押すと確認のモーダルを開く"
      >
        <PreviewSection label="公開で送信したとき">
          <PublicSettingToggle
            initialIsPublic
            chatLogPublic={false}
            save={async () => ({ success: true })}
          />
        </PreviewSection>
        <PreviewSection label="保存に失敗するとき">
          <PublicSettingToggle
            initialIsPublic={false}
            chatLogPublic={false}
            save={async () => ({ success: false })}
          />
        </PreviewSection>
      </ComponentShowcase>
    </>
  );
}
