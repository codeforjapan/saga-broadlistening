import { type NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";

/**
 * Supabase Auth の OAuth 2.1 サーバーは、同意画面を Site URL（= web）+ /oauth/consent に開く。
 * 同意画面は admin にあるので、authorization_id を付けて admin へ転送する。
 */
export function GET(request: NextRequest) {
  const authorizationId = request.nextUrl.searchParams.get("authorization_id");
  const target = new URL("/oauth/consent", env.adminUrl);
  if (authorizationId) {
    target.searchParams.set("authorization_id", authorizationId);
  }
  return NextResponse.redirect(target);
}
