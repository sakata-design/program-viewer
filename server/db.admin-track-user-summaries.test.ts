import { describe, expect, it } from "vitest";
import {
  buildAdminTrackUserSummaries,
  resolveAdminTrackUserSummarySortOrder,
} from "./db";

describe("buildAdminTrackUserSummaries", () => {
  it("classifies users into health buckets with expected counters", () => {
    const users = [
      {
        id: 1,
        name: "Risk User",
        email: "risk@example.com",
        role: "user" as const,
      },
      {
        id: 2,
        name: "Watch User",
        email: "watch@example.com",
        role: "user" as const,
      },
      {
        id: 3,
        name: "Good User",
        email: "good@example.com",
        role: "user" as const,
      },
      {
        id: 4,
        name: "No Data User",
        email: "nodata@example.com",
        role: "user" as const,
      },
      {
        id: 9,
        name: "Admin User",
        email: "admin@example.com",
        role: "admin" as const,
      },
    ];

    const items = [
      // user 1: onTime 1 / evaluated 3 => 33% => risk
      {
        userId: 1,
        status: "completed" as const,
        dueDate: "2026-02-10",
        completedAt: "2026-02-10",
      },
      {
        userId: 1,
        status: "completed" as const,
        dueDate: "2026-02-11",
        completedAt: "2026-02-13",
      },
      {
        userId: 1,
        status: "in_progress" as const,
        dueDate: "2026-02-12",
        completedAt: null,
      },
      // user 2: onTime 1 / evaluated 2 => 50% => watch
      {
        userId: 2,
        status: "completed" as const,
        dueDate: "2026-02-10",
        completedAt: "2026-02-10",
      },
      {
        userId: 2,
        status: "completed" as const,
        dueDate: "2026-02-11",
        completedAt: "2026-02-13",
      },
      // user 3: onTime 4 / evaluated 5 => 80% => good
      {
        userId: 3,
        status: "completed" as const,
        dueDate: "2026-02-10",
        completedAt: "2026-02-10",
      },
      {
        userId: 3,
        status: "completed" as const,
        dueDate: "2026-02-11",
        completedAt: "2026-02-11",
      },
      {
        userId: 3,
        status: "completed" as const,
        dueDate: "2026-02-12",
        completedAt: "2026-02-12",
      },
      {
        userId: 3,
        status: "completed" as const,
        dueDate: "2026-02-13",
        completedAt: "2026-02-13",
      },
      {
        userId: 3,
        status: "completed" as const,
        dueDate: "2026-02-14",
        completedAt: "2026-02-15",
      },
      // admin: excluded by default
      {
        userId: 9,
        status: "completed" as const,
        dueDate: "2026-02-10",
        completedAt: "2026-02-10",
      },
    ];

    const result = buildAdminTrackUserSummaries(users, items, {
      todayDateOnly: "2026-02-15",
    });
    const byId = new Map(result.map(summary => [summary.userId, summary]));

    expect(result.map(summary => summary.userId)).toEqual([1, 2, 3, 4]);
    expect(byId.get(1)?.health).toBe("risk");
    expect(byId.get(1)?.onTimeRate).toBe(33);
    expect(byId.get(1)?.overdueOpenItems).toBe(1);
    expect(byId.get(2)?.health).toBe("watch");
    expect(byId.get(2)?.onTimeRate).toBe(50);
    expect(byId.get(3)?.health).toBe("good");
    expect(byId.get(3)?.onTimeRate).toBe(80);
    expect(byId.get(4)?.health).toBe("no_data");
    expect(byId.get(4)?.totalItems).toBe(0);
    expect(byId.has(9)).toBe(false);
  });

  it("marks users as watch when due-date-based evaluation is not possible", () => {
    const users = [
      { id: 1, name: "User", email: "user@example.com", role: "user" as const },
    ];
    const items = [
      {
        userId: 1,
        status: "completed" as const,
        dueDate: null,
        completedAt: "2026-02-10",
      },
      {
        userId: 1,
        status: "in_progress" as const,
        dueDate: null,
        completedAt: null,
      },
    ];

    const [summary] = buildAdminTrackUserSummaries(users, items, {
      todayDateOnly: "2026-02-15",
    });

    expect(summary.health).toBe("watch");
    expect(summary.dueItems).toBe(0);
    expect(summary.onTimeRate).toBeNull();
  });

  it("normalizes timestamp completions in Tokyo business time", () => {
    const users = [
      { id: 1, name: "User", email: "user@example.com", role: "user" as const },
    ];
    const items = [
      {
        userId: 1,
        status: "completed" as const,
        dueDate: "2026-02-10",
        completedAt: "2026-02-10T15:30:00.000Z",
      },
      {
        userId: 1,
        status: "in_progress" as const,
        dueDate: "2026-02-09",
        completedAt: null,
      },
    ];

    const [summary] = buildAdminTrackUserSummaries(users, items, {
      todayDateOnly: "2026-02-11",
    });

    expect(summary.dueItems).toBe(2);
    expect(summary.lateCompletedItems).toBe(1);
    expect(summary.overdueOpenItems).toBe(1);
    expect(summary.onTimeRate).toBe(0);
  });

  it("treats mysql-style completion timestamps as date-only values", () => {
    const users = [
      { id: 1, name: "User", email: "user@example.com", role: "user" as const },
    ];
    const items = [
      {
        userId: 1,
        status: "completed" as const,
        dueDate: "2026-02-10",
        completedAt: "2026-02-10 23:30:00",
      },
    ];

    const [summary] = buildAdminTrackUserSummaries(users, items, {
      todayDateOnly: "2026-02-11",
    });

    expect(summary.dueItems).toBe(1);
    expect(summary.onTimeCompletedItems).toBe(1);
    expect(summary.lateCompletedItems).toBe(0);
  });

  it("applies sortOrder to health tie-breakers", () => {
    const users = [
      {
        id: 10,
        name: "Low Completion",
        email: "lc@example.com",
        role: "user" as const,
      },
      {
        id: 20,
        name: "High Completion",
        email: "hc@example.com",
        role: "user" as const,
      },
      {
        id: 30,
        name: "More Overdue",
        email: "mo@example.com",
        role: "user" as const,
      },
      {
        id: 40,
        name: "Less Overdue",
        email: "lo@example.com",
        role: "user" as const,
      },
    ];

    const items = [
      // user 10: risk, completion 25%
      {
        userId: 10,
        status: "completed" as const,
        dueDate: "2026-02-10",
        completedAt: "2026-02-10",
      },
      {
        userId: 10,
        status: "in_progress" as const,
        dueDate: "2026-02-11",
        completedAt: null,
      },
      {
        userId: 10,
        status: "in_progress" as const,
        dueDate: "2026-02-12",
        completedAt: null,
      },
      {
        userId: 10,
        status: "in_progress" as const,
        dueDate: "2026-02-13",
        completedAt: null,
      },
      // user 20: risk, completion 50%
      {
        userId: 20,
        status: "completed" as const,
        dueDate: "2026-02-10",
        completedAt: "2026-02-10",
      },
      {
        userId: 20,
        status: "completed" as const,
        dueDate: "2026-02-11",
        completedAt: "2026-02-12",
      },
      {
        userId: 20,
        status: "in_progress" as const,
        dueDate: "2026-02-12",
        completedAt: null,
      },
      {
        userId: 20,
        status: "in_progress" as const,
        dueDate: "2026-02-16",
        completedAt: null,
      },
      // user 30: risk, completion 50%, overdue 2
      {
        userId: 30,
        status: "completed" as const,
        dueDate: "2026-02-10",
        completedAt: "2026-02-10",
      },
      {
        userId: 30,
        status: "completed" as const,
        dueDate: "2026-02-11",
        completedAt: "2026-02-12",
      },
      {
        userId: 30,
        status: "in_progress" as const,
        dueDate: "2026-02-12",
        completedAt: null,
      },
      {
        userId: 30,
        status: "in_progress" as const,
        dueDate: "2026-02-13",
        completedAt: null,
      },
      // user 40: risk, completion 50%, overdue 1 (one due date in future)
      {
        userId: 40,
        status: "completed" as const,
        dueDate: "2026-02-10",
        completedAt: "2026-02-10",
      },
      {
        userId: 40,
        status: "completed" as const,
        dueDate: "2026-02-11",
        completedAt: "2026-02-12",
      },
      {
        userId: 40,
        status: "in_progress" as const,
        dueDate: "2026-02-12",
        completedAt: null,
      },
      {
        userId: 40,
        status: "in_progress" as const,
        dueDate: "2026-02-16",
        completedAt: null,
      },
    ];

    const asc = buildAdminTrackUserSummaries(users, items, {
      todayDateOnly: "2026-02-15",
      sortBy: "health",
      sortOrder: "asc",
    });
    const desc = buildAdminTrackUserSummaries(users, items, {
      todayDateOnly: "2026-02-15",
      sortBy: "health",
      sortOrder: "desc",
    });

    expect(asc.map(summary => summary.userId)).toEqual([10, 30, 20, 40]);
    expect(desc.map(summary => summary.userId)).toEqual([40, 20, 30, 10]);
  });

  it("uses day-boundary comparison with provided today date", () => {
    const users = [
      {
        id: 1,
        name: "Boundary",
        email: "boundary@example.com",
        role: "user" as const,
      },
    ];
    const items = [
      {
        userId: 1,
        status: "in_progress" as const,
        dueDate: "2026-02-14",
        completedAt: null,
      },
    ];

    const sameDay = buildAdminTrackUserSummaries(users, items, {
      todayDateOnly: "2026-02-14",
    });
    const nextDay = buildAdminTrackUserSummaries(users, items, {
      todayDateOnly: "2026-02-15",
    });

    expect(sameDay[0].overdueOpenItems).toBe(0);
    expect(nextDay[0].overdueOpenItems).toBe(1);
  });
});

describe("resolveAdminTrackUserSummarySortOrder", () => {
  it("returns defaults based on sort key", () => {
    expect(resolveAdminTrackUserSummarySortOrder("health")).toBe("asc");
    expect(resolveAdminTrackUserSummarySortOrder("name")).toBe("asc");
    expect(resolveAdminTrackUserSummarySortOrder("completionRate")).toBe(
      "desc"
    );
    expect(resolveAdminTrackUserSummarySortOrder("onTimeRate")).toBe("desc");
  });

  it("prioritizes explicit sort order", () => {
    expect(resolveAdminTrackUserSummarySortOrder("health", "desc")).toBe(
      "desc"
    );
    expect(resolveAdminTrackUserSummarySortOrder("onTimeRate", "asc")).toBe(
      "asc"
    );
  });
});
