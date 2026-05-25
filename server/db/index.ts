// Re-export all public API from split modules
export { getDb } from "./connection";

export {
  RoadmapSaveError,
  KanbanCompletionValidationError,
  KanbanItemNotFoundError,
  classifyRoadmapSaveError,
  extractMysqlErrorMeta,
  type RoadmapSaveErrorCode,
  type RoadmapSavePhase,
  type CompletionValidationField,
  type MysqlErrorMeta,
} from "./errors";

export { getRoadmapSchemaMissingDetails } from "./schema-check";

export {
  isValidHttpUrl,
  normalizePrUrl,
  validateCompletionRequirements,
} from "./validation";

export {
  upsertUser,
  getUserByOpenId,
  updateUserName,
  getAllUsers,
  calculateCourseProgress,
  getAllCourseProgress,
  initializeKanbanItems,
  getKanbanItems,
  updateKanbanStatus,
  updateKanbanItemDetails,
  toggleKanbanCompletionByCurriculumKey,
  updateKanbanStatusByCurriculumKey,
  getKanbanItemsByUserId,
  syncKanbanWithProgress,
  getKanbanItemsByTrack,
  getKanbanItemsByUserIdAndTrack,
  saveRoadmap,
  getRoadmapByTrack,
  buildAdminTrackUserSummaries,
  resolveAdminTrackUserSummarySortOrder,
  getAdminTrackUserSummaries,
  type AdminTrackUserSummaryHealth,
  type AdminTrackUserSummarySortBy,
  type AdminTrackUserSummarySortOrder,
  type AdminTrackUserSummary,
} from "./operations";
