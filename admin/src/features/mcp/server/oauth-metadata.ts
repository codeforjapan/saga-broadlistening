import "server-only";

import { env } from "@/lib/env";

/**
 * MCP エンドポイント（/api/mcp）の保護リソースのメタデータ（RFC 9728）を置くパス。
 * RFC 9728 の規則どおり、リソースのパスを /.well-known/oauth-protected-resource の後ろにつなげる。
 */
export const MCP_RESOURCE_METADATA_PATH =
  "/.well-known/oauth-protected-resource/api/mcp";

/**
 * MCP のアクセストークンを発行する認可サーバー（Supabase Auth）の URL。
 * Supabase Auth の OAuth メタデータの issuer と一致し、同意 API もこの下にある。
 */
export function getSupabaseAuthUrl(): string {
  return `${env.supabaseUrl.replace(/\/$/, "")}/auth/v1`;
}
