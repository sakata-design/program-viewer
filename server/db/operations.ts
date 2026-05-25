import { eq, and, asc, inArray } from "drizzle-orm";
import {
  users,
  kanbanItems,
  roadmaps,
  roadmapItemTimes,
} from "../../drizzle/schema";
import type { InferSelectModel, InferInsertModel } from "drizzle-orm";
import { ENV } from "../_core/env";
import {
  BUSINESS_TIMEZONE,
  compareDateOnlyStrings,
  formatDateOnlyInTimezone,
  normalizeDateOnlyValue,
} from "@shared/date";

import { getDb } from "./connection";
import {
  RoadmapSaveError,
  KanbanCompletionValidationError,
  KanbanItemNotFoundError,
  classifyRoadmapSaveError,
  extractMysqlErrorMeta,
  type RoadmapSavePhase,
} from "./errors";
import { getRoadmapSchemaMissingDetails } from "./schema-check";
import {
  isValidHttpUrl,
  normalizePrUrl,
  validateCompletionRequirements,
} from "./validation";

type InsertUser = InferInsertModel<typeof users>;
type KanbanItem = InferSelectModel<typeof kanbanItems>;
type Roadmap = InferSelectModel<typeof roadmaps>;

// ===== User Operations =====

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date().toISOString();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date().toISOString();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function updateUserName(
  userId: number,
  newName: string
): Promise<void> {
  if (!newName || newName.trim().length === 0) {
    throw new Error("User name cannot be empty");
  }

  if (newName.length > 100) {
    throw new Error("User name must be 100 characters or less");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot update user name: database not available");
    return;
  }

  try {
    await db
      .update(users)
      .set({ name: newName.trim() })
      .where(eq(users.id, userId));
  } catch (error) {
    console.error("[Database] Failed to update user name:", error);
    throw error;
  }
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];

  try {
    return await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      })
      .from(users)
      .orderBy(asc(users.name));
  } catch (error) {
    console.error("[Database] Failed to get all users:", error);
    return [];
  }
}

// ===== Progress Operations =====

export async function calculateCourseProgress(
  userId: number,
  courseId: string
) {
  const db = await getDb();
  if (!db) {
    console.warn(
      "[Database] Cannot calculate progress: database not available"
    );
    return { completedCount: 0, totalCount: 0, completionPercentage: 0 };
  }

  try {
    const items = await db
      .select()
      .from(kanbanItems)
      .where(
        and(eq(kanbanItems.userId, userId), eq(kanbanItems.courseId, courseId))
      );

    const totalCount = items.length;
    const completedCount = items.filter(
      item => item.status === "completed"
    ).length;
    const completionPercentage =
      totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    return { completedCount, totalCount, completionPercentage };
  } catch (error) {
    console.error("[Database] Failed to calculate progress:", error);
    return { completedCount: 0, totalCount: 0, completionPercentage: 0 };
  }
}

export async function getAllCourseProgress(userId: number) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get all progress: database not available");
    return [];
  }

  try {
    const items = await db
      .select()
      .from(kanbanItems)
      .where(eq(kanbanItems.userId, userId));

    const progressByCoure: Record<
      string,
      {
        courseId: string;
        completedCount: number;
        totalCount: number;
        completionPercentage: number;
      }
    > = {};

    items.forEach(item => {
      if (!progressByCoure[item.courseId]) {
        progressByCoure[item.courseId] = {
          courseId: item.courseId,
          completedCount: 0,
          totalCount: 0,
          completionPercentage: 0,
        };
      }
      progressByCoure[item.courseId].totalCount++;
      if (item.status === "completed") {
        progressByCoure[item.courseId].completedCount++;
      }
    });

    Object.values(progressByCoure).forEach(progress => {
      progress.completionPercentage =
        progress.totalCount > 0
          ? Math.round((progress.completedCount / progress.totalCount) * 100)
          : 0;
    });

    return Object.values(progressByCoure);
  } catch (error) {
    console.error("[Database] Failed to get all progress:", error);
    return [];
  }
}

// ===== Kanban Operations =====

export async function initializeKanbanItems(
  userId: number,
  courseId: string,
  items: {
    chapterId: string;
    itemId: string;
    itemTitle: string;
    sortOrder: number;
    hasAssignment?: boolean;
    prRequired?: boolean;
  }[]
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  try {
    await db.transaction(async tx => {
      for (const item of items) {
        await tx
          .insert(kanbanItems)
          .values({
            userId,
            courseId,
            chapterId: item.chapterId,
            itemId: item.itemId,
            itemTitle: item.itemTitle,
            sortOrder: item.sortOrder,
            hasAssignment: item.hasAssignment ? 1 : 0,
            prRequired: (item.prRequired ?? item.hasAssignment) ? 1 : 0,
            status: "not_started",
          })
          .onDuplicateKeyUpdate({
            set: {
              itemTitle: item.itemTitle,
              hasAssignment: item.hasAssignment ? 1 : 0,
              prRequired: (item.prRequired ?? item.hasAssignment) ? 1 : 0,
            },
          });
      }
    });
  } catch (error) {
    console.error("[Database] Failed to initialize kanban items:", error);
    throw error;
  }
}

export async function getKanbanItems(
  userId: number,
  courseId: string
): Promise<KanbanItem[]> {
  const db = await getDb();
  if (!db) return [];

  try {
    return await db
      .select()
      .from(kanbanItems)
      .where(
        and(eq(kanbanItems.userId, userId), eq(kanbanItems.courseId, courseId))
      )
      .orderBy(asc(kanbanItems.sortOrder));
  } catch (error) {
    console.error("[Database] Failed to get kanban items:", error);
    return [];
  }
}

export async function updateKanbanStatus(
  userId: number,
  itemIds: number[],
  status: "not_started" | "in_progress" | "completed",
  sortOrders: { id: number; sortOrder: number }[],
  completedAt?: string | null
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const normalizedCompletedAt = normalizeDateOnlyValue(completedAt);

  try {
    await db.transaction(async tx => {
      if (status === "completed" && itemIds.length > 0) {
        const targetItems = await tx
          .select()
          .from(kanbanItems)
          .where(
            and(
              eq(kanbanItems.userId, userId),
              inArray(kanbanItems.id, itemIds)
            )
          );

        for (const item of targetItems) {
          validateCompletionRequirements(item, {
            completedAt: normalizedCompletedAt ?? undefined,
          });
        }
      }

      for (const itemId of itemIds) {
        await tx
          .update(kanbanItems)
          .set(
            status === "completed"
              ? {
                  status,
                  ...(normalizedCompletedAt
                    ? { completedAt: normalizedCompletedAt }
                    : {}),
                }
              : { status, completedAt: null }
          )
          .where(
            and(eq(kanbanItems.id, itemId), eq(kanbanItems.userId, userId))
          );
      }
      for (const so of sortOrders) {
        await tx
          .update(kanbanItems)
          .set({ sortOrder: so.sortOrder })
          .where(
            and(eq(kanbanItems.id, so.id), eq(kanbanItems.userId, userId))
          );
      }
    });
  } catch (error) {
    console.error("[Database] Failed to update kanban status:", error);
    throw error;
  }
}

export async function updateKanbanItemDetails(
  userId: number,
  id: number,
  data: {
    dueDate?: string | null;
    completedAt?: string | null;
    prUrl?: string | null;
  }
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  try {
    const currentRows = await db
      .select()
      .from(kanbanItems)
      .where(and(eq(kanbanItems.id, id), eq(kanbanItems.userId, userId)))
      .limit(1);

    if (currentRows.length === 0) {
      throw new KanbanItemNotFoundError();
    }

    const current = currentRows[0];
    const updateSet: Record<string, unknown> = {};
    const normalizedDueDate = normalizeDateOnlyValue(data.dueDate);
    const normalizedCompletedAt = normalizeDateOnlyValue(data.completedAt);
    if (data.dueDate !== undefined) updateSet.dueDate = normalizedDueDate;
    if (data.completedAt !== undefined)
      updateSet.completedAt = normalizedCompletedAt;
    let normalizedPrUrl: string | null | undefined = undefined;
    if (data.prUrl !== undefined) {
      normalizedPrUrl = normalizePrUrl(data.prUrl);
      if (normalizedPrUrl && !isValidHttpUrl(normalizedPrUrl)) {
        throw new KanbanCompletionValidationError(current.id, [], ["prUrl"]);
      }
      updateSet.prUrl = normalizedPrUrl;
    }

    if (
      current.status === "completed" &&
      (data.completedAt !== undefined || data.prUrl !== undefined)
    ) {
      validateCompletionRequirements(current, {
        completedAt:
          data.completedAt !== undefined
            ? normalizedCompletedAt
            : current.completedAt,
        prUrl: data.prUrl !== undefined ? normalizedPrUrl : current.prUrl,
      });
    }

    if (Object.keys(updateSet).length === 0) return;

    await db
      .update(kanbanItems)
      .set(updateSet)
      .where(and(eq(kanbanItems.id, id), eq(kanbanItems.userId, userId)));
  } catch (error) {
    console.error("[Database] Failed to update kanban item details:", error);
    throw error;
  }
}

export async function toggleKanbanCompletionByCurriculumKey(
  userId: number,
  data: {
    trackId: string;
    courseId: string;
    itemId: string;
    completed: boolean;
    completedAt?: string | null;
    prUrl?: string | null;
  }
): Promise<KanbanItem> {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  const target = await db
    .select()
    .from(kanbanItems)
    .where(
      and(
        eq(kanbanItems.userId, userId),
        eq(kanbanItems.trackId, data.trackId),
        eq(kanbanItems.courseId, data.courseId),
        eq(kanbanItems.itemId, data.itemId)
      )
    )
    .limit(1);

  if (target.length === 0) {
    throw new KanbanItemNotFoundError();
  }

  const item = target[0];
  const normalizedCompletedAt = normalizeDateOnlyValue(data.completedAt);
  const normalizedPrUrl = normalizePrUrl(data.prUrl);
  if (normalizedPrUrl && !isValidHttpUrl(normalizedPrUrl)) {
    throw new KanbanCompletionValidationError(item.id, [], ["prUrl"]);
  }

  if (data.completed) {
    validateCompletionRequirements(item, {
      completedAt: normalizedCompletedAt,
      prUrl: normalizedPrUrl,
    });

    await db
      .update(kanbanItems)
      .set({
        status: "completed",
        completedAt: normalizedCompletedAt ?? item.completedAt,
        prUrl: normalizedPrUrl ?? item.prUrl,
      })
      .where(and(eq(kanbanItems.id, item.id), eq(kanbanItems.userId, userId)));
  } else {
    await db
      .update(kanbanItems)
      .set({
        status: "in_progress",
        completedAt: null,
      })
      .where(and(eq(kanbanItems.id, item.id), eq(kanbanItems.userId, userId)));
  }

  const updated = await db
    .select()
    .from(kanbanItems)
    .where(and(eq(kanbanItems.id, item.id), eq(kanbanItems.userId, userId)))
    .limit(1);

  if (updated.length === 0) {
    throw new KanbanItemNotFoundError();
  }

  return updated[0];
}

export async function updateKanbanStatusByCurriculumKey(
  userId: number,
  data: {
    trackId: string;
    courseId: string;
    itemId: string;
    status: "not_started" | "in_progress" | "completed";
    completedAt?: string | null;
    prUrl?: string | null;
  }
): Promise<KanbanItem> {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  const target = await db
    .select()
    .from(kanbanItems)
    .where(
      and(
        eq(kanbanItems.userId, userId),
        eq(kanbanItems.trackId, data.trackId),
        eq(kanbanItems.courseId, data.courseId),
        eq(kanbanItems.itemId, data.itemId)
      )
    )
    .limit(1);

  if (target.length === 0) {
    throw new KanbanItemNotFoundError();
  }

  const item = target[0];
  const normalizedCompletedAt = normalizeDateOnlyValue(data.completedAt);
  const normalizedPrUrl = normalizePrUrl(data.prUrl);
  if (normalizedPrUrl && !isValidHttpUrl(normalizedPrUrl)) {
    throw new KanbanCompletionValidationError(item.id, [], ["prUrl"]);
  }

  if (data.status === "completed") {
    validateCompletionRequirements(item, {
      completedAt: normalizedCompletedAt,
      prUrl: normalizedPrUrl,
    });

    await db
      .update(kanbanItems)
      .set({
        status: "completed",
        completedAt: normalizedCompletedAt ?? item.completedAt,
        prUrl: normalizedPrUrl ?? item.prUrl,
      })
      .where(and(eq(kanbanItems.id, item.id), eq(kanbanItems.userId, userId)));
  } else {
    await db
      .update(kanbanItems)
      .set({
        status: data.status,
        completedAt: null,
      })
      .where(and(eq(kanbanItems.id, item.id), eq(kanbanItems.userId, userId)));
  }

  const updated = await db
    .select()
    .from(kanbanItems)
    .where(and(eq(kanbanItems.id, item.id), eq(kanbanItems.userId, userId)))
    .limit(1);

  if (updated.length === 0) {
    throw new KanbanItemNotFoundError();
  }

  return updated[0];
}

export async function getKanbanItemsByUserId(
  userId: number,
  courseId: string
): Promise<KanbanItem[]> {
  const db = await getDb();
  if (!db) return [];

  try {
    return await db
      .select()
      .from(kanbanItems)
      .where(
        and(eq(kanbanItems.userId, userId), eq(kanbanItems.courseId, courseId))
      )
      .orderBy(asc(kanbanItems.sortOrder));
  } catch (error) {
    console.error("[Database] Failed to get kanban items for user:", error);
    return [];
  }
}

export async function syncKanbanWithProgress(
  userId: number,
  courseId: string,
  chapterId: string,
  itemId: string,
  completed: boolean
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  try {
    if (completed) {
      await db
        .update(kanbanItems)
        .set({
          status: "completed",
          completedAt: formatDateOnlyInTimezone(),
        })
        .where(
          and(
            eq(kanbanItems.userId, userId),
            eq(kanbanItems.courseId, courseId),
            eq(kanbanItems.chapterId, chapterId),
            eq(kanbanItems.itemId, itemId)
          )
        );
    }
  } catch (error) {
    console.error("[Database] Failed to sync kanban with progress:", error);
  }
}

export async function getKanbanItemsByTrack(
  userId: number,
  trackId: string
): Promise<KanbanItem[]> {
  const db = await getDb();
  if (!db) return [];

  try {
    return await db
      .select()
      .from(kanbanItems)
      .where(
        and(eq(kanbanItems.userId, userId), eq(kanbanItems.trackId, trackId))
      )
      .orderBy(asc(kanbanItems.sortOrder));
  } catch (error) {
    console.error("[Database] Failed to get kanban items by track:", error);
    return [];
  }
}

export async function getKanbanItemsByUserIdAndTrack(
  userId: number,
  trackId: string
): Promise<KanbanItem[]> {
  const db = await getDb();
  if (!db) return [];

  try {
    return await db
      .select()
      .from(kanbanItems)
      .where(
        and(eq(kanbanItems.userId, userId), eq(kanbanItems.trackId, trackId))
      )
      .orderBy(asc(kanbanItems.sortOrder));
  } catch (error) {
    console.error(
      "[Database] Failed to get kanban items for user by track:",
      error
    );
    return [];
  }
}

// ===== Roadmap Operations =====

export async function saveRoadmap(
  userId: number,
  trackId: string,
  startDate: string,
  dailyMinutes: number,
  items: {
    courseId: string;
    chapterId: string;
    itemId: string;
    itemTitle: string;
    minutes: number;
    startDateCsv: string;
    endDateCsv: string;
    hasAssignment?: boolean;
    prRequired?: boolean;
  }[],
  replaceExisting: boolean = false
): Promise<{ roadmapId: number }> {
  const db = await getDb();
  if (!db) {
    throw new RoadmapSaveError(
      "ROADMAP_SAVE_DB_UNAVAILABLE",
      "Database not available",
      undefined,
      "unknown"
    );
  }

  let phase: RoadmapSavePhase = "precheck_existing_data";

  try {
    const schemaMissingDetails = await getRoadmapSchemaMissingDetails();
    if (schemaMissingDetails.length > 0) {
      throw new RoadmapSaveError(
        "ROADMAP_SAVE_SCHEMA_MISSING",
        "Required roadmap schema is missing",
        undefined,
        phase,
        undefined,
        schemaMissingDetails.join("; ")
      );
    }

    const [existingRoadmap] = await db
      .select({ id: roadmaps.id })
      .from(roadmaps)
      .where(and(eq(roadmaps.userId, userId), eq(roadmaps.trackId, trackId)))
      .limit(1);
    const [existingKanban] = await db
      .select({ id: kanbanItems.id })
      .from(kanbanItems)
      .where(
        and(eq(kanbanItems.userId, userId), eq(kanbanItems.trackId, trackId))
      )
      .limit(1);

    const hasExistingData = Boolean(existingRoadmap) || Boolean(existingKanban);
    if (hasExistingData && !replaceExisting) {
      throw new RoadmapSaveError(
        "ROADMAP_SAVE_REPLACE_CONFIRM_REQUIRED",
        "Replace confirmation required before overwriting existing roadmap data",
        undefined,
        "precheck_existing_data"
      );
    }

    return await db.transaction(async tx => {
      phase = "roadmaps_upsert";
      await tx
        .insert(roadmaps)
        .values({ userId, trackId, startDate, dailyMinutes })
        .onDuplicateKeyUpdate({
          set: { startDate, dailyMinutes },
        });

      const [roadmapRow] = await tx
        .select({ id: roadmaps.id })
        .from(roadmaps)
        .where(and(eq(roadmaps.userId, userId), eq(roadmaps.trackId, trackId)))
        .limit(1);
      if (!roadmapRow) {
        throw new RoadmapSaveError(
          "ROADMAP_SAVE_UNKNOWN_DB_ERROR",
          "Failed to resolve roadmap id after upsert",
          undefined,
          "roadmaps_upsert"
        );
      }

      const roadmapId = roadmapRow.id;

      if (hasExistingData && replaceExisting) {
        phase = "replace_delete_existing";
        await tx
          .delete(roadmapItemTimes)
          .where(eq(roadmapItemTimes.roadmapId, roadmapId));
        await tx
          .delete(kanbanItems)
          .where(
            and(
              eq(kanbanItems.userId, userId),
              eq(kanbanItems.trackId, trackId)
            )
          );
      }

      phase = "roadmap_items_upsert";
      for (const item of items) {
        const startDateCsv = normalizeDateOnlyValue(item.startDateCsv);
        const endDateCsv = normalizeDateOnlyValue(item.endDateCsv);
        await tx
          .insert(roadmapItemTimes)
          .values({
            roadmapId,
            courseId: item.courseId,
            itemId: item.itemId,
            minutes: item.minutes,
            startDateCsv: startDateCsv ?? item.startDateCsv,
            endDateCsv: endDateCsv ?? item.endDateCsv,
          })
          .onDuplicateKeyUpdate({
            set: {
              minutes: item.minutes,
              startDateCsv: startDateCsv ?? item.startDateCsv,
              endDateCsv: endDateCsv ?? item.endDateCsv,
            },
          });
      }

      phase = "kanban_upsert";
      if (items.length > 0) {
        await tx.insert(kanbanItems).values(
          items.map((item, index) => ({
            userId,
            courseId: item.courseId,
            trackId,
            chapterId: item.chapterId,
            itemId: item.itemId,
            itemTitle: item.itemTitle,
            sortOrder: index,
            hasAssignment: item.hasAssignment ? 1 : 0,
            prRequired: (item.prRequired ?? item.hasAssignment) ? 1 : 0,
            status: "not_started" as const,
            dueDate: normalizeDateOnlyValue(item.endDateCsv) || null,
            completedAt: null,
            prUrl: null,
          }))
        );
      }

      return { roadmapId };
    });
  } catch (error) {
    const classified = classifyRoadmapSaveError(error, phase);
    const mysqlMeta = extractMysqlErrorMeta(classified.originalError ?? error);
    console.error("[Database] Failed to save roadmap:", {
      errorId: classified.errorId,
      code: classified.code,
      phase: classified.phase,
      detail: classified.detail,
      userId,
      trackId,
      itemCount: items.length,
      ...mysqlMeta,
      message: classified.message,
    });
    throw classified;
  }
}

export async function getRoadmapByTrack(
  userId: number,
  trackId: string
): Promise<Roadmap | null> {
  const db = await getDb();
  if (!db) return null;

  try {
    const result = await db
      .select()
      .from(roadmaps)
      .where(and(eq(roadmaps.userId, userId), eq(roadmaps.trackId, trackId)))
      .limit(1);

    return result.length > 0 ? result[0] : null;
  } catch (error) {
    console.error("[Database] Failed to get roadmap:", error);
    return null;
  }
}

// ===== Admin Operations =====

export type AdminTrackUserSummaryHealth = "good" | "watch" | "risk" | "no_data";

export type AdminTrackUserSummarySortBy =
  | "health"
  | "completionRate"
  | "onTimeRate"
  | "name";

export type AdminTrackUserSummarySortOrder = "asc" | "desc";

type AdminTrackUserSummarySourceUser = {
  id: number;
  name: string | null;
  email: string | null;
  role: "user" | "admin";
};

type AdminTrackUserSummarySourceItem = {
  userId: number;
  status: KanbanItem["status"];
  dueDate: string | null;
  completedAt: string | null;
};

export interface AdminTrackUserSummary {
  userId: number;
  name: string | null;
  email: string | null;
  role: "user" | "admin";
  totalItems: number;
  completedItems: number;
  inProgressItems: number;
  notStartedItems: number;
  completionRate: number;
  dueItems: number;
  onTimeCompletedItems: number;
  lateCompletedItems: number;
  overdueOpenItems: number;
  onTimeRate: number | null;
  isFinished: boolean;
  health: AdminTrackUserSummaryHealth;
}

function extractDateOnly(value: string | null | undefined): string | null {
  return (
    normalizeDateOnlyValue(value, {
      timeZone: BUSINESS_TIMEZONE,
    }) ?? null
  );
}

function getTodayDateOnlyInTimezone(
  timeZone: string = BUSINESS_TIMEZONE,
  baseDate: Date = new Date()
): string {
  return formatDateOnlyInTimezone(baseDate, timeZone);
}

function compareNullableNumbers(
  left: number | null,
  right: number | null,
  order: AdminTrackUserSummarySortOrder
): number {
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return order === "asc" ? left - right : right - left;
}

function compareNames(
  left: Pick<AdminTrackUserSummary, "name" | "email" | "userId">,
  right: Pick<AdminTrackUserSummary, "name" | "email" | "userId">,
  order: AdminTrackUserSummarySortOrder = "asc"
): number {
  const leftLabel = (left.name || left.email || `User #${left.userId}`).trim();
  const rightLabel = (
    right.name ||
    right.email ||
    `User #${right.userId}`
  ).trim();
  const result = leftLabel.localeCompare(rightLabel, "ja");
  if (result !== 0) {
    return order === "asc" ? result : -result;
  }
  return left.userId - right.userId;
}

export function resolveAdminTrackUserSummarySortOrder(
  sortBy: AdminTrackUserSummarySortBy,
  sortOrder?: AdminTrackUserSummarySortOrder
): AdminTrackUserSummarySortOrder {
  if (sortOrder) return sortOrder;
  return sortBy === "health" || sortBy === "name" ? "asc" : "desc";
}

export function buildAdminTrackUserSummaries(
  sourceUsers: AdminTrackUserSummarySourceUser[],
  sourceItems: AdminTrackUserSummarySourceItem[],
  options?: {
    includeAdmins?: boolean;
    sortBy?: AdminTrackUserSummarySortBy;
    sortOrder?: AdminTrackUserSummarySortOrder;
    todayDateOnly?: string;
  }
): AdminTrackUserSummary[] {
  const includeAdmins = options?.includeAdmins ?? false;
  const sortBy = options?.sortBy ?? "health";
  const sortOrder = resolveAdminTrackUserSummarySortOrder(
    sortBy,
    options?.sortOrder
  );
  const todayDateOnly = options?.todayDateOnly ?? getTodayDateOnlyInTimezone();

  const targetUsers = includeAdmins
    ? sourceUsers
    : sourceUsers.filter(user => user.role !== "admin");

  if (targetUsers.length === 0) {
    return [];
  }

  const targetUserIds = new Set(targetUsers.map(user => user.id));
  const summaryMap = new Map<number, AdminTrackUserSummary>();
  for (const user of targetUsers) {
    summaryMap.set(user.id, {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      totalItems: 0,
      completedItems: 0,
      inProgressItems: 0,
      notStartedItems: 0,
      completionRate: 0,
      dueItems: 0,
      onTimeCompletedItems: 0,
      lateCompletedItems: 0,
      overdueOpenItems: 0,
      onTimeRate: null,
      isFinished: false,
      health: "no_data",
    });
  }

  for (const item of sourceItems) {
    if (!targetUserIds.has(item.userId)) continue;
    const summary = summaryMap.get(item.userId);
    if (!summary) continue;

    summary.totalItems += 1;
    if (item.status === "completed") {
      summary.completedItems += 1;
    } else if (item.status === "in_progress") {
      summary.inProgressItems += 1;
    } else {
      summary.notStartedItems += 1;
    }

    const dueDate = extractDateOnly(item.dueDate);
    if (!dueDate) continue;

    summary.dueItems += 1;
    if (item.status === "completed") {
      const completedDate = extractDateOnly(item.completedAt);
      if (
        completedDate &&
        compareDateOnlyStrings(completedDate, dueDate) <= 0
      ) {
        summary.onTimeCompletedItems += 1;
      } else {
        summary.lateCompletedItems += 1;
      }
    } else if (compareDateOnlyStrings(dueDate, todayDateOnly) < 0) {
      summary.overdueOpenItems += 1;
    }
  }

  const healthOrder: Record<AdminTrackUserSummaryHealth, number> = {
    risk: 0,
    watch: 1,
    good: 2,
    no_data: 3,
  };

  const summaries = Array.from(summaryMap.values()).map(summary => {
    const evaluatedDueItems =
      summary.onTimeCompletedItems +
      summary.lateCompletedItems +
      summary.overdueOpenItems;

    summary.completionRate =
      summary.totalItems > 0
        ? Math.round((summary.completedItems / summary.totalItems) * 100)
        : 0;
    summary.onTimeRate =
      evaluatedDueItems > 0
        ? Math.round((summary.onTimeCompletedItems / evaluatedDueItems) * 100)
        : null;
    summary.isFinished =
      summary.totalItems > 0 && summary.completionRate === 100;

    if (summary.totalItems === 0) {
      summary.health = "no_data";
    } else if (evaluatedDueItems === 0) {
      summary.health = "watch";
    } else if ((summary.onTimeRate ?? 0) >= 80) {
      summary.health = "good";
    } else if ((summary.onTimeRate ?? 0) >= 50) {
      summary.health = "watch";
    } else {
      summary.health = "risk";
    }

    return summary;
  });

  summaries.sort((left, right) => {
    if (sortBy === "health") {
      const base =
        sortOrder === "asc"
          ? healthOrder[left.health] - healthOrder[right.health]
          : healthOrder[right.health] - healthOrder[left.health];
      if (base !== 0) return base;

      if (left.completionRate !== right.completionRate) {
        return sortOrder === "asc"
          ? left.completionRate - right.completionRate
          : right.completionRate - left.completionRate;
      }

      if (left.overdueOpenItems !== right.overdueOpenItems) {
        return sortOrder === "asc"
          ? right.overdueOpenItems - left.overdueOpenItems
          : left.overdueOpenItems - right.overdueOpenItems;
      }

      return compareNames(left, right, sortOrder);
    }

    if (sortBy === "completionRate") {
      if (left.completionRate !== right.completionRate) {
        return sortOrder === "asc"
          ? left.completionRate - right.completionRate
          : right.completionRate - left.completionRate;
      }
      return compareNames(left, right, "asc");
    }

    if (sortBy === "onTimeRate") {
      const byOnTimeRate = compareNullableNumbers(
        left.onTimeRate,
        right.onTimeRate,
        sortOrder
      );
      if (byOnTimeRate !== 0) return byOnTimeRate;
      return compareNames(left, right, "asc");
    }

    return compareNames(left, right, sortOrder);
  });

  return summaries;
}

export async function getAdminTrackUserSummaries(
  trackId: string,
  options?: {
    includeAdmins?: boolean;
    sortBy?: AdminTrackUserSummarySortBy;
    sortOrder?: AdminTrackUserSummarySortOrder;
  }
): Promise<AdminTrackUserSummary[]> {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  const includeAdmins = options?.includeAdmins ?? false;
  const sortBy = options?.sortBy ?? "health";
  const sortOrder = resolveAdminTrackUserSummarySortOrder(
    sortBy,
    options?.sortOrder
  );

  try {
    const allUsers = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      })
      .from(users)
      .orderBy(asc(users.name));
    const targetUsers = includeAdmins
      ? allUsers
      : allUsers.filter(user => user.role !== "admin");
    const targetUserIds = targetUsers.map(user => user.id);
    if (targetUserIds.length === 0) return [];

    const trackItems = await db
      .select({
        userId: kanbanItems.userId,
        status: kanbanItems.status,
        dueDate: kanbanItems.dueDate,
        completedAt: kanbanItems.completedAt,
      })
      .from(kanbanItems)
      .where(
        and(
          eq(kanbanItems.trackId, trackId),
          inArray(kanbanItems.userId, targetUserIds)
        )
      );

    return buildAdminTrackUserSummaries(targetUsers, trackItems, {
      includeAdmins,
      sortBy,
      sortOrder,
    });
  } catch (error) {
    console.error(
      "[Database] Failed to get admin track user summaries:",
      error
    );
    throw error;
  }
}
