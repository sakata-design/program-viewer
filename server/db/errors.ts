export type RoadmapSaveErrorCode =
  | "ROADMAP_SAVE_SCHEMA_MISSING"
  | "ROADMAP_SAVE_DB_PERMISSION_DENIED"
  | "ROADMAP_SAVE_DB_READ_ONLY"
  | "ROADMAP_SAVE_DUPLICATE_KEY"
  | "ROADMAP_SAVE_BAD_NULL"
  | "ROADMAP_SAVE_REPLACE_CONFIRM_REQUIRED"
  | "ROADMAP_SAVE_DB_UNAVAILABLE"
  | "ROADMAP_SAVE_VALIDATION_FAILED"
  | "ROADMAP_SAVE_UNKNOWN_DB_ERROR";

export type RoadmapSavePhase =
  | "precheck_existing_data"
  | "replace_delete_existing"
  | "roadmaps_upsert"
  | "roadmap_items_upsert"
  | "kanban_upsert"
  | "unknown";

export class RoadmapSaveError extends Error {
  constructor(
    public readonly code: RoadmapSaveErrorCode,
    message: string,
    public readonly originalError?: unknown,
    public readonly phase: RoadmapSavePhase = "unknown",
    public readonly errorId: string = createRoadmapSaveErrorId(),
    public readonly detail?: string
  ) {
    super(message);
    this.name = "RoadmapSaveError";
  }
}

export type CompletionValidationField = "completedAt" | "prUrl";

export class KanbanCompletionValidationError extends Error {
  constructor(
    public readonly itemId: number,
    public readonly missingFields: CompletionValidationField[],
    public readonly invalidFields: CompletionValidationField[] = []
  ) {
    super("Completion requirements are not met");
    this.name = "KanbanCompletionValidationError";
  }
}

export class KanbanItemNotFoundError extends Error {
  constructor(message: string = "Kanban item not found") {
    super(message);
    this.name = "KanbanItemNotFoundError";
  }
}

export function createRoadmapSaveErrorId(): string {
  return `roadmap-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

// ===== MySQL Error Extraction =====

type MysqlLikeError = {
  code?: string;
  errno?: number;
  sqlState?: string;
  sqlMessage?: string;
  message?: string;
};

export type MysqlErrorMeta = {
  mysqlCode: string | null;
  errno: number | null;
  sqlState: string | null;
  rawMessage: string | null;
  rawSqlMessage: string | null;
};

function unwrapErrorChain(
  error: unknown,
  maxDepth: number = 12
): MysqlLikeError[] {
  const queue: unknown[] = [error];
  const chain: MysqlLikeError[] = [];
  const seen = new Set<unknown>();

  while (queue.length > 0 && chain.length < maxDepth) {
    const current = queue.shift();
    if (!current || typeof current !== "object" || seen.has(current)) continue;
    seen.add(current);

    const err = current as MysqlLikeError & {
      cause?: unknown;
      originalError?: unknown;
      error?: unknown;
      errors?: unknown[];
    };

    chain.push(err);

    if (err.cause !== undefined) queue.push(err.cause);
    if (err.originalError !== undefined) queue.push(err.originalError);
    if (err.error !== undefined) queue.push(err.error);
    if (Array.isArray(err.errors)) queue.push(...err.errors);
  }

  return chain;
}

export function extractMysqlErrorMeta(error: unknown): MysqlErrorMeta {
  const chain = unwrapErrorChain(error);
  const source =
    chain.find(
      item =>
        typeof item?.code === "string" ||
        typeof item?.errno === "number" ||
        typeof item?.sqlState === "string" ||
        typeof item?.sqlMessage === "string"
    ) ||
    chain.find(item => typeof item?.message === "string") ||
    (error as MysqlLikeError);

  const mysqlCode = typeof source?.code === "string" ? source.code : null;
  const errno = typeof source?.errno === "number" ? source.errno : null;
  const sqlState =
    typeof source?.sqlState === "string" ? source.sqlState : null;
  const rawMessage =
    typeof source?.message === "string" ? source.message : null;
  const rawSqlMessage =
    typeof source?.sqlMessage === "string" ? source.sqlMessage : null;

  return { mysqlCode, errno, sqlState, rawMessage, rawSqlMessage };
}

// ===== Error Classification =====

const SCHEMA_ERROR_CODES = new Set([
  "ER_NO_SUCH_TABLE",
  "ER_BAD_FIELD_ERROR",
  "ER_BAD_TABLE_ERROR",
]);
const SCHEMA_ERROR_ERRNOS = new Set([1051, 1054, 1146]);

const PERMISSION_ERROR_CODES = new Set([
  "ER_DBACCESS_DENIED_ERROR",
  "ER_ACCESS_DENIED_ERROR",
  "ER_TABLEACCESS_DENIED_ERROR",
  "ER_COLUMNACCESS_DENIED_ERROR",
  "ER_SPECIFIC_ACCESS_DENIED_ERROR",
]);
const PERMISSION_ERROR_ERRNOS = new Set([1044, 1045, 1142, 1143, 1227]);

const READ_ONLY_ERROR_CODES = new Set(["ER_OPTION_PREVENTS_STATEMENT"]);
const READ_ONLY_ERROR_ERRNOS = new Set([1290]);

const DUPLICATE_KEY_ERROR_CODES = new Set(["ER_DUP_ENTRY"]);
const DUPLICATE_KEY_ERROR_ERRNOS = new Set([1062]);

const BAD_NULL_ERROR_CODES = new Set([
  "ER_BAD_NULL_ERROR",
  "ER_NO_DEFAULT_FOR_FIELD",
]);
const BAD_NULL_ERROR_ERRNOS = new Set([1048, 1364]);

const VALIDATION_ERROR_CODES = new Set([
  "ER_DATA_TOO_LONG",
  "ER_TRUNCATED_WRONG_VALUE",
  "ER_WARN_DATA_OUT_OF_RANGE",
]);
const VALIDATION_ERROR_ERRNOS = new Set([1264, 1265, 1366, 1406]);

export function classifyRoadmapSaveError(
  error: unknown,
  phase: RoadmapSavePhase = "unknown"
): RoadmapSaveError {
  if (error instanceof RoadmapSaveError) {
    if (error.phase !== "unknown" || phase === "unknown") {
      return error;
    }

    return new RoadmapSaveError(
      error.code,
      error.message,
      error.originalError,
      phase,
      error.errorId,
      error.detail
    );
  }

  const chain = unwrapErrorChain(error);
  const hasCode = (codes: Set<string>) =>
    chain.some(item => typeof item?.code === "string" && codes.has(item.code));
  const hasErrno = (errnos: Set<number>) =>
    chain.some(
      item => typeof item?.errno === "number" && errnos.has(item.errno)
    );
  const message = chain
    .map(item => `${item?.message || ""} ${item?.sqlMessage || ""}`)
    .join(" ")
    .toLowerCase();

  if (message.includes("database not available")) {
    return new RoadmapSaveError(
      "ROADMAP_SAVE_DB_UNAVAILABLE",
      "Database not available",
      error,
      phase
    );
  }

  if (hasCode(PERMISSION_ERROR_CODES) || hasErrno(PERMISSION_ERROR_ERRNOS)) {
    return new RoadmapSaveError(
      "ROADMAP_SAVE_DB_PERMISSION_DENIED",
      "Database permission denied while saving roadmap",
      error,
      phase
    );
  }

  if (
    hasCode(READ_ONLY_ERROR_CODES) ||
    hasErrno(READ_ONLY_ERROR_ERRNOS) ||
    message.includes("read only")
  ) {
    return new RoadmapSaveError(
      "ROADMAP_SAVE_DB_READ_ONLY",
      "Database is in read-only mode",
      error,
      phase
    );
  }

  if (
    hasCode(DUPLICATE_KEY_ERROR_CODES) ||
    hasErrno(DUPLICATE_KEY_ERROR_ERRNOS)
  ) {
    return new RoadmapSaveError(
      "ROADMAP_SAVE_DUPLICATE_KEY",
      "Duplicate key error while saving roadmap",
      error,
      phase
    );
  }

  if (
    hasCode(BAD_NULL_ERROR_CODES) ||
    hasErrno(BAD_NULL_ERROR_ERRNOS) ||
    message.includes("cannot be null") ||
    message.includes("doesn't have a default value")
  ) {
    return new RoadmapSaveError(
      "ROADMAP_SAVE_BAD_NULL",
      "Required column was null while saving roadmap",
      error,
      phase
    );
  }

  if (
    hasCode(SCHEMA_ERROR_CODES) ||
    hasErrno(SCHEMA_ERROR_ERRNOS) ||
    message.includes("unknown column") ||
    message.includes("doesn't exist")
  ) {
    return new RoadmapSaveError(
      "ROADMAP_SAVE_SCHEMA_MISSING",
      "Required roadmap schema is missing",
      error,
      phase,
      undefined,
      message.length > 0 ? message.slice(0, 300) : undefined
    );
  }

  if (hasCode(VALIDATION_ERROR_CODES) || hasErrno(VALIDATION_ERROR_ERRNOS)) {
    return new RoadmapSaveError(
      "ROADMAP_SAVE_VALIDATION_FAILED",
      "Roadmap payload failed database validation",
      error,
      phase
    );
  }

  return new RoadmapSaveError(
    "ROADMAP_SAVE_UNKNOWN_DB_ERROR",
    "Unknown database error while saving roadmap",
    error,
    phase,
    undefined,
    message.length > 0 ? message.slice(0, 300) : undefined
  );
}
