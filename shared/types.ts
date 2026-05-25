/**
 * Curriculum Viewer - 型定義
 */

export interface Course {
  id: string;
  title: string;
  description?: string;
  desc?: string;
  contentSource?: "github" | "embedded";
  owner: string;
  repo: string;
  branch: string;
  icon?: string;
  color?: string;
  disabled?: boolean;
}

export interface CurriculumItem {
  id: string;
  title: string;
  path: string;
  estimatedMinutes?: number;
  hasAssignment?: boolean;
  prRequired?: boolean;
}

export interface Chapter {
  id: string;
  title: string;
  courseId?: string;
  items: CurriculumItem[];
}

export interface CurriculumIndex {
  curriculumId: string;
  title: string;
  description?: string;
  chapters: Chapter[];
}

export interface Track {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  courseIds: string[];
}

export enum ViewState {
  SELECT = "SELECT",
  LOADING = "LOADING",
  MAIN = "MAIN",
  ERROR = "ERROR",
}

export interface FlatItem {
  chapterId: string;
  chapterTitle: string;
  item: CurriculumItem;
}

/** 看板ステータス */
export type KanbanStatus = "not_started" | "in_progress" | "completed";

/** 看板カラム定義 */
export const KANBAN_COLUMNS: { id: KanbanStatus; title: string }[] = [
  { id: "not_started", title: "未着手" },
  { id: "in_progress", title: "進行中" },
  { id: "completed", title: "完了" },
];

/** 看板アイテム (フロントエンド用) */
export interface KanbanItemData {
  id: number;
  userId: number;
  courseId: string;
  trackId?: string | null;
  chapterId: string;
  itemId: string;
  itemTitle: string | null;
  status: KanbanStatus;
  sortOrder: number | null;
  dueDate: string | null;
  completedAt: string | null;
  prUrl: string | null;
  chapterTitle?: string;
  hasAssignment?: boolean;
  prRequired?: boolean;
}

/** ロードマップデータ（フロントエンド用） */
export interface RoadmapData {
  id: number;
  trackId: string;
  startDate: string;
  dailyMinutes: number;
  createdAt: string;
}

/** ロードマップ保存時の項目データ */
export interface RoadmapItemInput {
  courseId: string;
  chapterId: string;
  itemId: string;
  itemTitle: string;
  minutes: number;
  startDateCSV: string;
  endDateCSV: string;
  hasAssignment?: boolean;
  prRequired?: boolean;
}
