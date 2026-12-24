import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  LOGIN_NEXT_PARAM,
  safeNextPath,
} from "@/features/auth/shared/utils/safe-next-path";
import { checkAdminPermission } from "@/lib/auth/permissions";
import { routes } from "@/lib/routes";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  // MCP エンドポイントはBearerトークンで独自認証する。Supabase auth の呼び出しを避けるため
  // updateSession() より前にバイパスする。
  // NOTE: `startsWith("/api/mcp")` だと `/api/mcpfoo` も一致するため、境界を意識した比較にする。
  const pathname = request.nextUrl.pathname;
  if (pathname === "/api/mcp" || pathname.startsWith("/api/mcp/")) {
    return NextResponse.next();
  }
  // OAuth の保護リソースのメタデータ（RFC 9728）は、MCP クライアントが未認証で読む
  if (pathname.startsWith("/.well-known/oauth-protected-resource")) {
    return NextResponse.next();
  }
  // /api/tests/* も同様に、共有シークレットヘッダーで独自認証する
  // （requireSecretHeader）ため、Supabaseセッションを要求するmiddlewareをバイパスする。
  if (pathname.startsWith("/api/tests/")) {
    return NextResponse.next();
  }

  const { supabaseResponse, user } = await updateSession(request);

  // OAuth コールバックはそのまま通す（Route Handler で処理する）
  if (request.nextUrl.pathname === "/api/auth/callback") {
    return supabaseResponse;
  }

  // ログインページへのアクセスで、既にログイン済みの場合
  if (request.nextUrl.pathname === "/login") {
    if (user && checkAdminPermission(user)) {
      const next = safeNextPath(
        request.nextUrl.searchParams.get(LOGIN_NEXT_PARAM)
      );
      return NextResponse.redirect(
        new URL(next ?? routes.bills(), request.url)
      );
    }
    // ログインページは常にアクセス可能
    return supabaseResponse;
  }

  // 保護されたルートへのアクセス
  // 未認証の場合
  // ログイン後に元のページ（OAuth の同意画面など）へ戻れるよう、戻り先を next に載せる
  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const next = safeNextPath(
      `${request.nextUrl.pathname}${request.nextUrl.search}`
    );
    if (next) url.searchParams.set(LOGIN_NEXT_PARAM, next);
    return NextResponse.redirect(url);
  }

  // admin権限チェック
  if (!checkAdminPermission(user)) {
    // 権限がない場合もログイン画面へ
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("error", "unauthorized");
    return NextResponse.redirect(url);
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
