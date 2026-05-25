import { describe, expect, it } from "vitest";
import { getSessionCookieOptions } from "./cookies";

describe("getSessionCookieOptions", () => {
  it("uses SameSite=None for secure requests", () => {
    const req = {
      protocol: "https",
      headers: {},
    } as any;

    expect(getSessionCookieOptions(req)).toMatchObject({
      httpOnly: true,
      path: "/",
      sameSite: "none",
      secure: true,
    });
  });

  it("uses SameSite=Lax for insecure requests", () => {
    const req = {
      protocol: "http",
      headers: {},
    } as any;

    expect(getSessionCookieOptions(req)).toMatchObject({
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: false,
    });
  });

  it("treats x-forwarded-proto=https as secure", () => {
    const req = {
      protocol: "http",
      headers: {
        "x-forwarded-proto": "https",
      },
    } as any;

    expect(getSessionCookieOptions(req)).toMatchObject({
      sameSite: "none",
      secure: true,
    });
  });
});
