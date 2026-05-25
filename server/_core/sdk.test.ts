import { describe, expect, it, vi } from "vitest";

describe("sdk session verification", () => {
  it("accepts an empty name in session payload", async () => {
    vi.resetModules();
    const originalJwtSecret = process.env.JWT_SECRET;
    const originalAppId = process.env.VITE_APP_ID;
    const originalOAuthServerUrl = process.env.OAUTH_SERVER_URL;
    process.env.JWT_SECRET = "test-secret";
    process.env.VITE_APP_ID = "test-app-id";
    process.env.OAUTH_SERVER_URL = "http://example.com";

    try {
      const { sdk } = await import("./sdk");

      const token = await sdk.createSessionToken("test-open-id", {
        name: "",
        expiresInMs: 60_000,
      });

      const session = await sdk.verifySession(token);

      expect(session).toEqual({
        openId: "test-open-id",
        appId: "test-app-id",
        name: "",
      });
    } finally {
      process.env.JWT_SECRET = originalJwtSecret;
      process.env.VITE_APP_ID = originalAppId;
      process.env.OAUTH_SERVER_URL = originalOAuthServerUrl;
    }
  });

  it("throws when JWT_SECRET is missing", async () => {
    vi.resetModules();
    const originalJwtSecret = process.env.JWT_SECRET;
    const originalAppId = process.env.VITE_APP_ID;
    const originalOAuthServerUrl = process.env.OAUTH_SERVER_URL;
    delete process.env.JWT_SECRET;
    process.env.VITE_APP_ID = "test-app-id";
    process.env.OAUTH_SERVER_URL = "http://example.com";

    try {
      const { sdk } = await import("./sdk");

      await expect(sdk.createSessionToken("test-open-id")).rejects.toThrow(
        /JWT_SECRET/i
      );
    } finally {
      process.env.JWT_SECRET = originalJwtSecret;
      process.env.VITE_APP_ID = originalAppId;
      process.env.OAUTH_SERVER_URL = originalOAuthServerUrl;
    }
  });
});
