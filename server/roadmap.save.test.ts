import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import * as db from "./db";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(userId: number = 1): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: userId,
    openId: `test-user-${userId}`,
    email: `user${userId}@example.com`,
    name: `Test User ${userId}`,
    loginMethod: "manus",
    role: "user",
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

const buildValidRoadmapInput = (replaceExisting?: boolean) => ({
  trackId: "foundation-track",
  startDate: "2026-02-11",
  dailyMinutes: 60,
  replaceExisting,
  items: [
    {
      courseId: "git",
      chapterId: "unit1",
      itemId: "setup",
      itemTitle: "Setup",
      minutes: 60,
      startDateCsv: "2026-02-11",
      endDateCsv: "2026-02-11",
    },
  ],
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("roadmap.save", () => {
  it("saves roadmap with replaceExisting=false by default", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const saveRoadmapSpy = vi
      .spyOn(db, "saveRoadmap")
      .mockResolvedValue({ roadmapId: 101 });

    const result = await caller.roadmap.save(buildValidRoadmapInput());

    expect(result).toEqual({ success: true, roadmapId: 101 });
    expect(saveRoadmapSpy).toHaveBeenCalledWith(
      1,
      "foundation-track",
      "2026-02-11",
      60,
      expect.any(Array),
      false
    );
  });

  it("passes replaceExisting=true when explicitly provided", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const saveRoadmapSpy = vi
      .spyOn(db, "saveRoadmap")
      .mockResolvedValue({ roadmapId: 102 });

    const result = await caller.roadmap.save(buildValidRoadmapInput(true));

    expect(result).toEqual({ success: true, roadmapId: 102 });
    expect(saveRoadmapSpy).toHaveBeenCalledWith(
      1,
      "foundation-track",
      "2026-02-11",
      60,
      expect.any(Array),
      true
    );
  });

  it("rejects malformed startDate before hitting the database", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const saveRoadmapSpy = vi.spyOn(db, "saveRoadmap");

    await expect(
      caller.roadmap.save({
        ...buildValidRoadmapInput(),
        startDate: "2026/02/11",
      })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "startDate must be YYYY-MM-DD format",
    });

    expect(saveRoadmapSpy).not.toHaveBeenCalled();
  });

  it("rejects impossible startDate values before hitting the database", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const saveRoadmapSpy = vi.spyOn(db, "saveRoadmap");

    await expect(
      caller.roadmap.save({
        ...buildValidRoadmapInput(),
        startDate: "2026-02-31",
      })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "startDate must be YYYY-MM-DD format",
    });

    expect(saveRoadmapSpy).not.toHaveBeenCalled();
  });

  it("rejects malformed roadmap item dates before hitting the database", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const saveRoadmapSpy = vi.spyOn(db, "saveRoadmap");

    await expect(
      caller.roadmap.save({
        ...buildValidRoadmapInput(),
        items: [
          {
            ...buildValidRoadmapInput().items[0],
            endDateCsv: "2026/02/11",
          },
        ],
      })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "items[0].endDateCsv must be YYYY-MM-DD format",
    });

    expect(saveRoadmapSpy).not.toHaveBeenCalled();
  });

  it("returns replace-confirmation error when server requires explicit overwrite", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    vi.spyOn(db, "saveRoadmap").mockRejectedValue(
      new db.RoadmapSaveError(
        "ROADMAP_SAVE_REPLACE_CONFIRM_REQUIRED",
        "Replace confirmation required before overwriting existing roadmap data",
        undefined,
        "precheck_existing_data",
        "roadmap-test-error-id"
      )
    );

    await expect(
      caller.roadmap.save(buildValidRoadmapInput())
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: expect.stringContaining(
        "ROADMAP_SAVE_REPLACE_CONFIRM_REQUIRED|roadmap-test-error-id|precheck_existing_data"
      ),
    });
  });

  it("rejects unauthenticated requests", async () => {
    const ctx: TrpcContext = {
      user: null,
      req: {
        protocol: "https",
        headers: {},
      } as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    };

    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.roadmap.save({
        trackId: "foundation-track",
        startDate: "2026-02-11",
        dailyMinutes: 60,
        items: [],
      })
    ).rejects.toThrow("Please login (10001)");
  });
});
