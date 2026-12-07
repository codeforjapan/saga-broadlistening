import { describe, expect, it } from "vitest";
import {
  isAllowedRedirectUri,
  isValidAuthorizationId,
  oauthConsentErrorMessage,
  parseAllowedRedirectOrigins,
} from "./oauth-consent";

describe("parseAllowedRedirectOrigins", () => {
  it("カンマ区切りをオリジンの一覧にする", () => {
    expect(
      parseAllowedRedirectOrigins(
        " https://claude.ai/api/mcp/auth_callback , https://example.com "
      )
    ).toEqual(["https://claude.ai", "https://example.com"]);
  });

  it("未設定・空・URL でない値は無視する", () => {
    expect(parseAllowedRedirectOrigins(undefined)).toEqual([]);
    expect(parseAllowedRedirectOrigins("")).toEqual([]);
    expect(parseAllowedRedirectOrigins("not a url,,")).toEqual([]);
  });
});

describe("isAllowedRedirectUri", () => {
  const allowed = ["https://claude.ai"];

  it("http のループバックはポートを問わず許す", () => {
    expect(isAllowedRedirectUri("http://localhost:53682/callback", [])).toBe(
      true
    );
    expect(isAllowedRedirectUri("http://127.0.0.1:9999/cb", [])).toBe(true);
    expect(isAllowedRedirectUri("http://[::1]:8080/cb", [])).toBe(true);
  });

  it("許可リストのオリジンは https なら許す", () => {
    expect(
      isAllowedRedirectUri("https://claude.ai/api/mcp/auth_callback", allowed)
    ).toBe(true);
  });

  it("許可リストにないオリジンは拒否する", () => {
    expect(isAllowedRedirectUri("https://evil.example.com/cb", allowed)).toBe(
      false
    );
    expect(
      isAllowedRedirectUri("https://claude.ai.evil.example.com/cb", allowed)
    ).toBe(false);
  });

  it("ループバックでも https 以外の外部ホストや別スキームは拒否する", () => {
    expect(isAllowedRedirectUri("http://claude.ai/cb", allowed)).toBe(false);
    expect(isAllowedRedirectUri("myapp://callback", allowed)).toBe(false);
    expect(isAllowedRedirectUri("http://localhost.evil.com/cb", [])).toBe(
      false
    );
  });

  it("認証情報つきの URL や壊れた URL は拒否する", () => {
    expect(isAllowedRedirectUri("http://user:pass@localhost/cb", [])).toBe(
      false
    );
    expect(isAllowedRedirectUri("not a url", [])).toBe(false);
  });
});

describe("isValidAuthorizationId", () => {
  it("英数字の ID を通す", () => {
    expect(isValidAuthorizationId("dbpxkeiapfcu6a4zf2mmlqxehzvfk6bu")).toBe(
      true
    );
  });

  it("空・記号・長すぎる値は通さない", () => {
    expect(isValidAuthorizationId(null)).toBe(false);
    expect(isValidAuthorizationId("")).toBe(false);
    expect(isValidAuthorizationId("../x")).toBe(false);
    expect(isValidAuthorizationId("a".repeat(129))).toBe(false);
  });
});

describe("oauthConsentErrorMessage", () => {
  it("理由のコードを文言にする", () => {
    expect(oauthConsentErrorMessage("redirect_not_allowed")).toContain(
      "戻り先"
    );
    expect(oauthConsentErrorMessage("invalid_request")).toContain("期限");
  });

  it("知らないコードや未指定は null", () => {
    expect(oauthConsentErrorMessage("<script>")).toBeNull();
    expect(oauthConsentErrorMessage(null)).toBeNull();
  });
});
