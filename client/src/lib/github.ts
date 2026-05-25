import { z } from "zod";
import { Course, CurriculumIndex } from "@/../../shared/types";
import {
  getEmbeddedCurriculum,
  getEmbeddedMarkdown,
} from "./embeddedCurriculums";

const getBaseUrl = (course: Course): string => {
  const cleanBranch = course.branch.replace("refs/heads/", "");
  return `https://raw.githubusercontent.com/${course.owner}/${course.repo}/${cleanBranch}`;
};

const curriculumItemSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    path: z.string().min(1),
    estimatedMinutes: z.number().finite().nonnegative(),
    hasAssignment: z.boolean(),
    prRequired: z.boolean().optional(),
  })
  .passthrough();

const chapterSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    items: z.array(curriculumItemSchema),
  })
  .passthrough();

const curriculumIndexSchema = z
  .object({
    curriculumId: z.string().min(1),
    title: z.string().min(1),
    description: z.string().optional(),
    chapters: z.array(chapterSchema),
  })
  .passthrough();

// プログラムデータのメモリキャッシュ（5分間有効）
const curriculumCache = new Map<
  string,
  { data: CurriculumIndex; timestamp: number }
>();
const CACHE_DURATION = 60 * 60 * 1000; // 1時間（カリキュラムデータは静的）

const getCacheKey = (course: Course): string =>
  `${course.owner}/${course.repo}/${course.branch}`;

export const fetchCurriculum = async (
  course: Course
): Promise<CurriculumIndex> => {
  if (course.contentSource === "embedded") {
    const embedded = getEmbeddedCurriculum(course.id);
    if (!embedded) {
      throw new Error(`Embedded curriculum not found: ${course.id}`);
    }
    return embedded;
  }

  const cacheKey = getCacheKey(course);
  const cached = curriculumCache.get(cacheKey);

  // キャッシュが有効な場合はキャッシュから返す
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }

  const url = `${getBaseUrl(course)}/index.json`;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch curriculum: ${response.statusText}`);
    }
    const data = await response.json();
    const parsed = curriculumIndexSchema.safeParse(data);
    if (!parsed.success) {
      console.error("Invalid curriculum index.json:", parsed.error.flatten());
      throw new Error(
        "プログラムデータ（index.json）の形式が不正です。hasAssignment / estimatedMinutes などを確認してください。"
      );
    }

    // キャッシュに保存
    const result = parsed.data as CurriculumIndex;
    curriculumCache.set(cacheKey, { data: result, timestamp: Date.now() });
    return result;
  } catch (error) {
    console.error("Error fetching curriculum:", error);
    throw error;
  }
};

// マークダウンデータのメモリキャッシュ（5分間有効）
const markdownCache = new Map<string, { data: string; timestamp: number }>();

export const fetchMarkdown = async (
  course: Course,
  path: string
): Promise<string> => {
  if (course.contentSource === "embedded") {
    const embedded = getEmbeddedMarkdown(course.id, path);
    if (embedded === null) {
      throw new Error(`Embedded markdown not found: ${course.id} / ${path}`);
    }
    return embedded;
  }

  const cacheKey = `${getCacheKey(course)}/${path}`;
  const cached = markdownCache.get(cacheKey);

  // キャッシュが有効な場合はキャッシュから返す
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }

  const url = `${getBaseUrl(course)}/${path}`;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch content: ${response.statusText}`);
    }
    const text = await response.text();

    // キャッシュに保存
    markdownCache.set(cacheKey, { data: text, timestamp: Date.now() });
    return text;
  } catch (error) {
    console.error("Error fetching markdown:", error);
    throw error;
  }
};

// キャッシュの無効化（必要に応じて呼び出す）
export const invalidateCache = (course?: Course): void => {
  if (course) {
    const prefix = getCacheKey(course);
    const curriculumKeys = Array.from(curriculumCache.keys());
    for (const key of curriculumKeys) {
      if (key === prefix) curriculumCache.delete(key);
    }
    const markdownKeys = Array.from(markdownCache.keys());
    for (const key of markdownKeys) {
      if (key.startsWith(prefix)) markdownCache.delete(key);
    }
  } else {
    curriculumCache.clear();
    markdownCache.clear();
  }
};

export const resolveImageUrl = (
  course: Course,
  imagePath: string,
  currentFilePath?: string
): string => {
  if (imagePath.startsWith("http")) {
    return imagePath;
  }

  const baseUrl = getBaseUrl(course);

  if (imagePath.startsWith("/")) {
    return `${baseUrl}${imagePath}`;
  }

  if (!currentFilePath) {
    return `${baseUrl}/${imagePath}`;
  }

  try {
    const currentFileUrl = new URL(`${baseUrl}/${currentFilePath}`);
    const resolvedUrl = new URL(imagePath, currentFileUrl);
    return resolvedUrl.href;
  } catch (e) {
    console.warn(
      "Failed to resolve relative path, falling back to simple concatenation",
      e
    );
    const cleanPath = imagePath.startsWith("/")
      ? imagePath.slice(1)
      : imagePath;
    return `${baseUrl}/${cleanPath}`;
  }
};
