import type { KanbanStatus } from "./types";

export type CourseProgressState = Record<string, KanbanStatus>;
export type TrackProgressState = Record<string, CourseProgressState>;
export type LocalProgressState = Record<string, TrackProgressState>;

function isKanbanStatus(value: unknown): value is KanbanStatus {
  return (
    value === "not_started" || value === "in_progress" || value === "completed"
  );
}

function isCourseProgressState(value: unknown): value is CourseProgressState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  return Object.values(value).every(isKanbanStatus);
}

export function parseLocalProgressState(raw: unknown): LocalProgressState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const progress: LocalProgressState = {};

  for (const [trackId, trackValue] of Object.entries(raw)) {
    if (
      !trackValue ||
      typeof trackValue !== "object" ||
      Array.isArray(trackValue)
    ) {
      continue;
    }

    const courseStateEntries = Object.entries(trackValue).filter(
      (entry): entry is [string, CourseProgressState] =>
        isCourseProgressState(entry[1])
    );
    if (courseStateEntries.length === 0) continue;

    progress[trackId] = Object.fromEntries(
      courseStateEntries.map(([courseId, state]) => [courseId, { ...state }])
    );
  }

  return progress;
}

export function getTrackCourseProgress(
  progress: LocalProgressState,
  trackId: string | null | undefined,
  courseId: string | null | undefined
): CourseProgressState {
  if (!trackId || !courseId) return {};
  return progress[trackId]?.[courseId] || {};
}

export function clearTrackCourseProgress(
  progress: LocalProgressState,
  trackId: string | null | undefined,
  courseId: string | null | undefined
): LocalProgressState {
  if (!trackId || !courseId) return progress;

  const trackProgress = progress[trackId];
  if (!trackProgress || !(courseId in trackProgress)) {
    return progress;
  }

  const { [courseId]: _removed, ...restCourseProgress } = trackProgress;
  if (Object.keys(restCourseProgress).length === 0) {
    const { [trackId]: _removedTrack, ...restProgress } = progress;
    return restProgress;
  }

  return {
    ...progress,
    [trackId]: restCourseProgress,
  };
}

export function setTrackCourseProgress(
  progress: LocalProgressState,
  trackId: string | null | undefined,
  courseId: string | null | undefined,
  courseProgress: CourseProgressState
): LocalProgressState {
  if (!trackId || !courseId) return progress;
  if (Object.keys(courseProgress).length === 0) {
    return clearTrackCourseProgress(progress, trackId, courseId);
  }

  const prevCourseProgress = progress[trackId]?.[courseId] || {};
  const prevKeys = Object.keys(prevCourseProgress).sort();
  const nextKeys = Object.keys(courseProgress).sort();
  const unchanged =
    prevKeys.length === nextKeys.length &&
    prevKeys.every(
      (key, index) =>
        key === nextKeys[index] &&
        prevCourseProgress[key] === courseProgress[nextKeys[index]]
    );

  if (unchanged) return progress;

  return {
    ...progress,
    [trackId]: {
      ...(progress[trackId] || {}),
      [courseId]: { ...courseProgress },
    },
  };
}

export function updateTrackCourseItemStatus(
  progress: LocalProgressState,
  trackId: string | null | undefined,
  courseId: string | null | undefined,
  itemId: string,
  status: KanbanStatus
): LocalProgressState {
  if (!trackId || !courseId) return progress;

  const courseProgress = getTrackCourseProgress(progress, trackId, courseId);
  if (courseProgress[itemId] === status) return progress;

  return {
    ...progress,
    [trackId]: {
      ...(progress[trackId] || {}),
      [courseId]: {
        ...courseProgress,
        [itemId]: status,
      },
    },
  };
}
