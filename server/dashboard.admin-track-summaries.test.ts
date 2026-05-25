import { afterEach, describe, expect, it, vi } from "vitest";
import { NOT_ADMIN_ERR_MSG } from "@shared/const";
import { appRouter } from "./routers";
import * as db from "./db";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(
  role: "user" | "admin" = "admin",
  userId: number = 1
): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: userId,
    openId: `test-user-${userId}`,
    email: `user${userId}@example.com`,
    name: `Test User ${userId}`,
    loginMethod: "manus",
    role,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };

  return { ctx };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("dashboard adminGetTrackUserSummaries", () => {
  it("uses default options when optional parameters are omitted", async () => {
    const { ctx } = createAuthContext("admin");
    const caller = appRouter.createCaller(ctx);
    const spy = vi
      .spyOn(db, "getAdminTrackUserSummaries")
      .mockResolvedValue([]);

    await caller.dashboard.adminGetTrackUserSummaries({
      trackId: "foundation-track",
    });

    expect(spy).toHaveBeenCalledWith("foundation-track", {
      includeAdmins: false,
      sortBy: "health",
      sortOrder: "asc",
    });
  });

  it("keeps explicit sort order and includeAdmins values", async () => {
    const { ctx } = createAuthContext("admin");
    const caller = appRouter.createCaller(ctx);
    const spy = vi
      .spyOn(db, "getAdminTrackUserSummaries")
      .mockResolvedValue([]);

    await caller.dashboard.adminGetTrackUserSummaries({
      trackId: "foundation-track",
      includeAdmins: true,
      sortBy: "onTimeRate",
      sortOrder: "asc",
    });

    expect(spy).toHaveBeenCalledWith("foundation-track", {
      includeAdmins: true,
      sortBy: "onTimeRate",
      sortOrder: "asc",
    });
  });

  it("rejects non-admin users", async () => {
    const { ctx } = createAuthContext("user");
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.dashboard.adminGetTrackUserSummaries({
        trackId: "foundation-track",
      })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: NOT_ADMIN_ERR_MSG,
    });
  });

  it("surfaces database failures instead of returning an empty summary", async () => {
    const { ctx } = createAuthContext("admin");
    const caller = appRouter.createCaller(ctx);

    vi.spyOn(db, "getAdminTrackUserSummaries").mockRejectedValue(
      new Error("Database not available")
    );

    await expect(
      caller.dashboard.adminGetTrackUserSummaries({
        trackId: "foundation-track",
      })
    ).rejects.toThrow("Database not available");
  });
});
