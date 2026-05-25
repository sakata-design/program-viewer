import { describe, expect, it } from "vitest";
import { classifyRoadmapSaveError, RoadmapSaveError } from "./db";

describe("classifyRoadmapSaveError", () => {
  it("maps permission errors", () => {
    const error = classifyRoadmapSaveError({
      code: "ER_TABLEACCESS_DENIED_ERROR",
      errno: 1142,
      sqlMessage: "INSERT command denied",
    });

    expect(error.code).toBe("ROADMAP_SAVE_DB_PERMISSION_DENIED");
    expect(error.errorId).toMatch(/^roadmap-/);
  });

  it("maps read-only errors", () => {
    const error = classifyRoadmapSaveError({
      errno: 1290,
      sqlMessage:
        "The MySQL server is running with the --read-only option so it cannot execute this statement",
    });

    expect(error.code).toBe("ROADMAP_SAVE_DB_READ_ONLY");
  });

  it("maps duplicate key errors", () => {
    const error = classifyRoadmapSaveError({
      code: "ER_DUP_ENTRY",
      errno: 1062,
      sqlMessage: "Duplicate entry",
    });

    expect(error.code).toBe("ROADMAP_SAVE_DUPLICATE_KEY");
  });

  it("maps bad-null errors", () => {
    const error = classifyRoadmapSaveError({
      code: "ER_BAD_NULL_ERROR",
      errno: 1048,
      sqlMessage: "Column 'chapterId' cannot be null",
    });

    expect(error.code).toBe("ROADMAP_SAVE_BAD_NULL");
  });

  it("maps schema errors", () => {
    const error = classifyRoadmapSaveError({
      errno: 1146,
      sqlMessage: "Table 'roadmaps' doesn't exist",
    });

    expect(error.code).toBe("ROADMAP_SAVE_SCHEMA_MISSING");
  });

  it("maps wrapped errors via cause chain", () => {
    const wrapped = {
      message: "Failed query execution",
      cause: {
        code: "ER_OPTION_PREVENTS_STATEMENT",
        errno: 1290,
        sqlMessage:
          "The MySQL server is running with the --read-only option so it cannot execute this statement",
      },
    };

    const error = classifyRoadmapSaveError(wrapped, "kanban_upsert");

    expect(error.code).toBe("ROADMAP_SAVE_DB_READ_ONLY");
    expect(error.phase).toBe("kanban_upsert");
  });

  it("maps schema errors from message text even without mysql code", () => {
    const error = classifyRoadmapSaveError({
      message: "Failed query: Unknown column 'trackId' in 'field list'",
    });

    expect(error.code).toBe("ROADMAP_SAVE_SCHEMA_MISSING");
    expect(error.detail).toContain("unknown column");
  });

  it("preserves detail when reclassifying existing roadmap error", () => {
    const original = new RoadmapSaveError(
      "ROADMAP_SAVE_SCHEMA_MISSING",
      "Required roadmap schema is missing",
      undefined,
      "unknown",
      "roadmap-fixed-id",
      "missing column: roadmapItemTimes.courseId"
    );

    const classified = classifyRoadmapSaveError(
      original,
      "roadmap_items_upsert"
    );

    expect(classified.errorId).toBe("roadmap-fixed-id");
    expect(classified.phase).toBe("roadmap_items_upsert");
    expect(classified.detail).toBe("missing column: roadmapItemTimes.courseId");
  });

  it("keeps already-classified errors as-is", () => {
    const original = new RoadmapSaveError(
      "ROADMAP_SAVE_DB_UNAVAILABLE",
      "Database not available",
      undefined,
      "unknown"
    );

    const classified = classifyRoadmapSaveError(original);
    expect(classified).toBe(original);
  });

  it("keeps errorId and applies phase when reclassifying existing roadmap error", () => {
    const original = new RoadmapSaveError(
      "ROADMAP_SAVE_UNKNOWN_DB_ERROR",
      "Unknown database error while saving roadmap"
    );

    const classified = classifyRoadmapSaveError(
      original,
      "roadmap_items_upsert"
    );
    expect(classified.code).toBe("ROADMAP_SAVE_UNKNOWN_DB_ERROR");
    expect(classified.phase).toBe("roadmap_items_upsert");
    expect(classified.errorId).toBe(original.errorId);
  });

  it("preserves replace-confirm-required error as-is", () => {
    const original = new RoadmapSaveError(
      "ROADMAP_SAVE_REPLACE_CONFIRM_REQUIRED",
      "Replace confirmation required before overwriting existing roadmap data",
      undefined,
      "precheck_existing_data"
    );

    const classified = classifyRoadmapSaveError(original, "kanban_upsert");
    expect(classified).toBe(original);
    expect(classified.code).toBe("ROADMAP_SAVE_REPLACE_CONFIRM_REQUIRED");
    expect(classified.phase).toBe("precheck_existing_data");
  });

  it("falls back to unknown for unhandled database errors", () => {
    const error = classifyRoadmapSaveError({
      code: "ER_SOMETHING_NEW",
      errno: 1999,
      sqlMessage: "Unexpected database failure",
    });

    expect(error.code).toBe("ROADMAP_SAVE_UNKNOWN_DB_ERROR");
    expect(error.errorId).toMatch(/^roadmap-/);
  });

  it("keeps a short detail message for unknown database errors", () => {
    const error = classifyRoadmapSaveError({
      message:
        "Failed query: alter table `roadmapItemTimes` add column `courseId` varchar(128)",
      sqlMessage: "Duplicate column name 'courseId'",
    });

    expect(error.code).toBe("ROADMAP_SAVE_UNKNOWN_DB_ERROR");
    expect(error.detail).toContain("duplicate column name");
  });
});
