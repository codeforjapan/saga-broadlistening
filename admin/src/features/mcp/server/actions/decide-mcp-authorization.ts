"use server";

import type { Route } from "next";
import { redirect } from "next/navigation";
import { requireAdminAccessToken } from "@/features/auth/server/lib/auth-server";
import { routes } from "@/lib/routes";
import { decideMcpAuthorization } from "../services/oauth-authorization";

/** 同意画面のフォーム（authorizationId と、押したボタンの decision）を受けて許可・拒否する */
export async function decideMcpAuthorizationAction(formData: FormData) {
  const rawId = formData.get("authorizationId");
  const authorizationId = typeof rawId === "string" ? rawId : "";
  const decision = formData.get("decision") === "approve" ? "approve" : "deny";

  // 同意 API はこのアクセストークンを Supabase Auth 側で検証する
  const accessToken = await requireAdminAccessToken();
  if (!accessToken) {
    redirect(routes.oauthConsent(authorizationId, "invalid_request") as Route);
  }

  const result = await decideMcpAuthorization(
    accessToken,
    authorizationId,
    decision
  );
  if (!result.ok) {
    redirect(routes.oauthConsent(authorizationId, result.error) as Route);
  }
  // 信用できない戻り先への拒否は、admin の画面で「拒否しました」と伝えて終える
  if (result.value.redirectUrl === null) {
    redirect(routes.oauthConsent(authorizationId, "denied") as Route);
  }
  // MCP クライアントの戻り先（認可コードまたは拒否の結果つき）へ戻す
  redirect(result.value.redirectUrl as Route);
}
