import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import * as db from "./db";
import type { TrpcContext } from "./_core/context";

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

afterEach(() => {
  vi.restoreAllMocks();
});

describe("dashboard completion validation", () => {
  it("rejects malformed completedAt on bulk status updates", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.dashboard.updateStatus({
        itemIds: [10],
        status: "completed",
        sortOrders: [{ id: 10, sortOrder: 0 }],
        completedAt: "2026/02/12",
      })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "completedAt must be YYYY-MM-DD format",
    });
  });

  it("returns validation payload when completed status update fails requirements", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    vi.spyOn(db, "updateKanbanStatus").mockRejectedValue(
      new db.KanbanCompletionValidationError(10, ["completedAt", "prUrl"], [])
    );

    const result = await caller.dashboard.updateStatus({
      itemIds: [10],
      status: "completed",
      sortOrders: [{ id: 10, sortOrder: 0 }],
    });

    expect(result).toEqual({
      success: false,
      validationError: {
        itemId: 10,
        missingFields: ["completedAt", "prUrl"],
        invalidFields: [],
      },
    });
  });

  it("keeps prUrl undefined on updateItem when client omits it", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const spy = vi
      .spyOn(db, "updateKanbanItemDetails")
      .mockResolvedValue(undefined);

    const result = await caller.dashboard.updateItem({
      id: 7,
      completedAt: "2026-02-12",
    });

    expect(result).toEqual({ success: true });
    expect(spy).toHaveBeenCalledWith(1, 7, {
      dueDate: undefined,
      completedAt: "2026-02-12",
      prUrl: undefined,
    });
  });

  it("rejects malformed dueDate on updateItem", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.dashboard.updateItem({
        id: 7,
        dueDate: "2026/02/12",
      })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "dueDate must be YYYY-MM-DD format",
    });
  });

  it("rejects impossible dueDate values on updateItem", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.dashboard.updateItem({
        id: 7,
        dueDate: "2026-02-31",
      })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "dueDate must be YYYY-MM-DD format",
    });
  });

  it("returns validation payload when updateItem violates completion rules", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    vi.spyOn(db, "updateKanbanItemDetails").mockRejectedValue(
      new db.KanbanCompletionValidationError(7, ["prUrl"], [])
    );

    const result = await caller.dashboard.updateItem({
      id: 7,
      prUrl: null,
    });

    expect(result).toEqual({
      success: false,
      validationError: {
        itemId: 7,
        missingFields: ["prUrl"],
        invalidFields: [],
      },
    });
  });

  it("returns validation payload when curriculum-key toggle violates completion rules", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    vi.spyOn(db, "toggleKanbanCompletionByCurriculumKey").mockRejectedValue(
      new db.KanbanCompletionValidationError(3, ["completedAt"], ["prUrl"])
    );

    const result = await caller.dashboard.toggleCompletionByCurriculumKey({
      trackId: "foundation-track",
      courseId: "git",
      itemId: "item-1",
      completed: true,
      completedAt: "2026-02-12",
      prUrl: "invalid",
    });

    expect(result).toEqual({
      success: false,
      validationError: {
        itemId: 3,
        missingFields: ["completedAt"],
        invalidFields: ["prUrl"],
      },
    });
  });

  it("keeps prUrl undefined on updateStatusByCurriculumKey when client omits it", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const spy = vi
      .spyOn(db, "updateKanbanStatusByCurriculumKey")
      .mockResolvedValue({
        id: 7,
        userId: 1,
        trackId: "foundation-track",
        courseId: "git",
        chapterId: "chapter-1",
        itemId: "item-1",
        itemTitle: "Item",
        hasAssignment: 1,
        prRequired: 1,
        status: "completed",
        sortOrder: 0,
        dueDate: "2026-02-12",
        completedAt: "2026-02-12",
        prUrl: "https://github.com/example/repo/pull/1",
        createdAt: "2026-02-12 00:00:00",
        updatedAt: "2026-02-12 00:00:00",
      });

    const result = await caller.dashboard.updateStatusByCurriculumKey({
      trackId: "foundation-track",
      courseId: "git",
      itemId: "item-1",
      status: "completed",
      completedAt: "2026-02-12",
    });

    expect(result.success).toBe(true);
    expect(spy).toHaveBeenCalledWith(1, {
      trackId: "foundation-track",
      courseId: "git",
      itemId: "item-1",
      status: "completed",
      completedAt: "2026-02-12",
      prUrl: undefined,
    });
  });
});
