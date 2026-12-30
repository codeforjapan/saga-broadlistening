import {
  metadataCorsOptionsRequestHandler,
  protectedResourceHandler,
} from "mcp-handler";
import { getSupabaseAuthUrl } from "@/features/mcp/server/oauth-metadata";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return protectedResourceHandler({
    authServerUrls: [getSupabaseAuthUrl()],
  })(req);
}

export const OPTIONS = metadataCorsOptionsRequestHandler();
