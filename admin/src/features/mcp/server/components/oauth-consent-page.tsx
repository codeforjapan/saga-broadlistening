import "server-only";

import { AlertCircle } from "lucide-react";
import type { Route } from "next";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminAccessToken } from "@/features/auth/server/lib/auth-server";
import { oauthConsentErrorMessage } from "../../shared/utils/oauth-consent";
import { decideMcpAuthorizationAction } from "../actions/decide-mcp-authorization";
import { getMcpAuthorizationRequest } from "../services/oauth-authorization";

type Props = {
  authorizationId: string | undefined;
  error: string | undefined;
};

/**
 * admin MCP の OAuth 同意画面。
 * MCP クライアント（Claude Code など）が、ログイン中の管理者として admin MCP を使うことを許可する。
 */
export async function OAuthConsentPage({ authorizationId, error }: Props) {
  const accessToken = await requireAdminAccessToken();

  // 拒否のあとは結果を伝えるだけにし、認可リクエストを取得し直さない
  if (error === "denied") {
    return (
      <ConsentCard>
        <p className="text-sm">{oauthConsentErrorMessage("denied")}</p>
      </ConsentCard>
    );
  }

  const result =
    accessToken && authorizationId
      ? await getMcpAuthorizationRequest(accessToken, authorizationId)
      : ({ ok: false, error: "invalid_request" } as const);

  if (result.ok && result.value.kind === "already_consented") {
    // MCP クライアントの戻り先（外部 URL）へ戻す
    redirect(result.value.redirectUrl as Route);
  }

  const errorMessage =
    oauthConsentErrorMessage(error) ??
    (result.ok ? null : oauthConsentErrorMessage(result.error));
  const request =
    result.ok && result.value.kind === "pending" ? result.value : null;

  return (
    <ConsentCard>
      {errorMessage && (
        <div className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{errorMessage}</p>
        </div>
      )}

      {request && (
        <>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground">アプリ</dt>
              <dd className="font-medium break-all">{request.clientName}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">戻り先</dt>
              <dd className="font-mono break-all">{request.redirectUri}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">許可する管理者</dt>
              <dd className="break-all">{request.userEmail ?? "-"}</dd>
            </div>
          </dl>

          <div className="space-y-2 text-sm">
            <p>
              許可すると、このアプリはあなたとして admin MCP
              のすべての操作を行えます。施策や意見募集の編集・削除、回答の公開、プロンプトの公開なども含みます。操作はあなたの名前で記録されます。
            </p>
            <p className="text-muted-foreground">
              自分で接続を始めたアプリでなければ、拒否してください。
            </p>
          </div>

          <form action={decideMcpAuthorizationAction} className="flex gap-3">
            <input
              type="hidden"
              name="authorizationId"
              value={request.authorizationId}
            />
            <Button
              type="submit"
              name="decision"
              value="deny"
              variant="outline"
              className="flex-1"
            >
              拒否
            </Button>
            {request.redirectAllowed && (
              <Button
                type="submit"
                name="decision"
                value="approve"
                className="flex-1"
              >
                許可
              </Button>
            )}
          </form>
          {!request.redirectAllowed && (
            <p className="text-sm text-destructive">
              {oauthConsentErrorMessage("redirect_not_allowed")}
            </p>
          )}
        </>
      )}
    </ConsentCard>
  );
}

function ConsentCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="text-xl font-bold">
            admin MCP への接続の許可
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">{children}</CardContent>
      </Card>
    </div>
  );
}
