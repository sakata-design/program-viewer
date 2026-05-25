import { getDb } from "./connection";

type RoadmapSchemaRequirement =
  | { kind: "table"; table: string }
  | { kind: "column"; table: string; column: string }
  | { kind: "index"; table: string; index: string; columns: string[] };

const ROADMAP_SCHEMA_REQUIREMENTS: RoadmapSchemaRequirement[] = [
  { kind: "table", table: "roadmaps" },
  { kind: "table", table: "roadmapItemTimes" },
  { kind: "table", table: "kanbanItems" },
  { kind: "column", table: "roadmaps", column: "userId" },
  { kind: "column", table: "roadmaps", column: "trackId" },
  { kind: "column", table: "roadmaps", column: "startDate" },
  { kind: "column", table: "roadmaps", column: "dailyMinutes" },
  { kind: "column", table: "roadmapItemTimes", column: "roadmapId" },
  { kind: "column", table: "roadmapItemTimes", column: "courseId" },
  { kind: "column", table: "roadmapItemTimes", column: "itemId" },
  { kind: "column", table: "roadmapItemTimes", column: "minutes" },
  { kind: "column", table: "roadmapItemTimes", column: "startDateCsv" },
  { kind: "column", table: "roadmapItemTimes", column: "endDateCsv" },
  { kind: "column", table: "kanbanItems", column: "userId" },
  { kind: "column", table: "kanbanItems", column: "courseId" },
  { kind: "column", table: "kanbanItems", column: "chapterId" },
  { kind: "column", table: "kanbanItems", column: "itemId" },
  { kind: "column", table: "kanbanItems", column: "trackId" },
  { kind: "column", table: "kanbanItems", column: "itemTitle" },
  { kind: "column", table: "kanbanItems", column: "status" },
  { kind: "column", table: "kanbanItems", column: "sortOrder" },
  { kind: "column", table: "kanbanItems", column: "dueDate" },
  { kind: "column", table: "kanbanItems", column: "completedAt" },
  { kind: "column", table: "kanbanItems", column: "prUrl" },
  { kind: "column", table: "kanbanItems", column: "hasAssignment" },
  { kind: "column", table: "kanbanItems", column: "prRequired" },
  {
    kind: "index",
    table: "roadmaps",
    index: "roadmaps_userId_trackId_unique",
    columns: ["userId", "trackId"],
  },
  {
    kind: "index",
    table: "roadmapItemTimes",
    index: "roadmapItemTimes_roadmapId_courseId_itemId_unique",
    columns: ["roadmapId", "courseId", "itemId"],
  },
];

const ROADMAP_COLUMN_LENGTH_REQUIREMENTS = [
  { table: "roadmapItemTimes", column: "courseId", length: 128 },
] as const;

type SchemaSnapshot = {
  tables: Set<string>;
  columnsByTable: Map<string, Set<string>>;
  columnLengthByTable: Map<string, Map<string, number>>;
  indexesByTable: Map<string, Map<string, string[]>>;
};

function toRows(result: unknown): Record<string, unknown>[] {
  if (!result) {
    throw new Error(
      "[toRows] Received null/undefined result from db.execute()"
    );
  }

  // mysql2 via Drizzle returns [RowDataPacket[], ResultSetHeader] tuple
  if (Array.isArray(result)) {
    const firstElement = result[0];
    if (Array.isArray(firstElement)) {
      // [rows[], metadata] — rows may be empty, which is valid
      return firstElement as Record<string, unknown>[];
    }
    // Array of plain objects (some drivers return rows directly)
    if (
      result.length === 0 ||
      (result.length > 0 &&
        typeof result[0] === "object" &&
        !Array.isArray(result[0]))
    ) {
      return result as Record<string, unknown>[];
    }
  }

  // Fallback: check for rows property (pg-style drivers)
  if (
    typeof result === "object" &&
    result !== null &&
    "rows" in result &&
    Array.isArray((result as { rows?: unknown[] }).rows)
  ) {
    return (result as { rows: Record<string, unknown>[] }).rows;
  }

  throw new Error(
    `[toRows] Unexpected result format from db.execute(): ${typeof result} (keys: ${typeof result === "object" && result !== null ? Object.keys(result).join(",") : "n/a"})`
  );
}

function normalizeIdentifier(value: unknown): string {
  return typeof value === "string" ? value.toLowerCase() : "";
}

function describeMissingRoadmapSchema(snapshot: SchemaSnapshot): string[] {
  const details: string[] = [];

  for (const requirement of ROADMAP_SCHEMA_REQUIREMENTS) {
    if (requirement.kind === "table") {
      if (!snapshot.tables.has(normalizeIdentifier(requirement.table))) {
        details.push(`missing table: ${requirement.table}`);
      }
      continue;
    }

    if (requirement.kind === "column") {
      const tableColumns = snapshot.columnsByTable.get(
        normalizeIdentifier(requirement.table)
      );
      if (
        !tableColumns ||
        !tableColumns.has(normalizeIdentifier(requirement.column))
      ) {
        details.push(
          `missing column: ${requirement.table}.${requirement.column}`
        );
      }
      continue;
    }

    const tableIndexes = snapshot.indexesByTable.get(
      normalizeIdentifier(requirement.table)
    );
    const actualColumns = tableIndexes?.get(
      normalizeIdentifier(requirement.index)
    );
    if (!actualColumns) {
      details.push(`missing index: ${requirement.table}.${requirement.index}`);
      continue;
    }

    if (
      actualColumns.join(",") !==
      requirement.columns.map(column => normalizeIdentifier(column)).join(",")
    ) {
      details.push(
        `mismatched index columns: ${requirement.table}.${requirement.index} expected (${requirement.columns.join(",")}) got (${actualColumns.join(",")})`
      );
    }
  }

  for (const requirement of ROADMAP_COLUMN_LENGTH_REQUIREMENTS) {
    const normalizedTable = normalizeIdentifier(requirement.table);
    const normalizedColumn = normalizeIdentifier(requirement.column);
    const tableColumns = snapshot.columnsByTable.get(normalizedTable);
    if (!tableColumns || !tableColumns.has(normalizedColumn)) {
      continue;
    }

    const actualLength = snapshot.columnLengthByTable
      .get(normalizedTable)
      ?.get(normalizedColumn);

    if (typeof actualLength !== "number") {
      continue;
    }

    if (actualLength < requirement.length) {
      details.push(
        `mismatched column length: ${requirement.table}.${requirement.column} expected varchar(${requirement.length}) got varchar(${actualLength})`
      );
    }
  }

  return details;
}

async function getRoadmapSchemaSnapshot(): Promise<SchemaSnapshot | null> {
  const db = await getDb();
  if (!db) {
    console.warn("[Schema Snapshot] Database connection not available");
    return null;
  }

  try {
    const tableRows = toRows(
      await db.execute(
        "SELECT table_name AS tableName FROM information_schema.tables WHERE table_schema = DATABASE()"
      )
    );
    const columnRows = toRows(
      await db.execute(
        "SELECT table_name AS tableName, column_name AS columnName, character_maximum_length AS characterMaximumLength FROM information_schema.columns WHERE table_schema = DATABASE()"
      )
    );
    const indexRows = toRows(
      await db.execute(
        "SELECT table_name AS tableName, index_name AS indexName, column_name AS columnName, seq_in_index AS seqInIndex FROM information_schema.statistics WHERE table_schema = DATABASE() AND index_name <> 'PRIMARY' ORDER BY table_name, index_name, seq_in_index"
      )
    );

    const tables = new Set<string>();
    for (const row of tableRows) {
      const tableName = normalizeIdentifier(row.tableName);
      if (tableName) tables.add(tableName);
    }

    const columnsByTable = new Map<string, Set<string>>();
    const columnLengthByTable = new Map<string, Map<string, number>>();
    for (const row of columnRows) {
      const tableName = normalizeIdentifier(row.tableName);
      const columnName = normalizeIdentifier(row.columnName);
      if (!tableName || !columnName) continue;

      const rawLength = row.characterMaximumLength;
      const parsedLength =
        typeof rawLength === "number"
          ? rawLength
          : Number.parseInt(String(rawLength ?? ""), 10);

      const set = columnsByTable.get(tableName) ?? new Set<string>();
      set.add(columnName);
      columnsByTable.set(tableName, set);

      if (Number.isFinite(parsedLength)) {
        const tableLengths = columnLengthByTable.get(tableName) ?? new Map();
        tableLengths.set(columnName, parsedLength);
        columnLengthByTable.set(tableName, tableLengths);
      }
    }

    const indexesByTable = new Map<string, Map<string, string[]>>();
    for (const row of indexRows) {
      const tableName = normalizeIdentifier(row.tableName);
      const indexName = normalizeIdentifier(row.indexName);
      const columnName = normalizeIdentifier(row.columnName);
      if (!tableName || !indexName || !columnName) continue;
      const tableIndexes = indexesByTable.get(tableName) ?? new Map();
      const indexColumns = tableIndexes.get(indexName) ?? [];
      indexColumns.push(columnName);
      tableIndexes.set(indexName, indexColumns);
      indexesByTable.set(tableName, tableIndexes);
    }

    return {
      tables,
      columnsByTable,
      columnLengthByTable,
      indexesByTable,
    };
  } catch (error) {
    console.error("[Schema Snapshot] Error during schema snapshot:", error);
    return null;
  }
}

export async function getRoadmapSchemaMissingDetails(): Promise<string[]> {
  const db = await getDb();
  if (!db) {
    return ["database unavailable during schema preflight"];
  }

  const snapshot = await getRoadmapSchemaSnapshot();
  if (!snapshot) {
    return ["database unavailable during schema preflight"];
  }

  return describeMissingRoadmapSchema(snapshot);
}
