import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { fetchCurriculum } from "@/lib/github";
import { KanbanBoard } from "@/components/dashboard/KanbanBoard";
import { KanbanCardEditDialog } from "@/components/dashboard/KanbanCardEditDialog";
import { COURSES } from "@shared/const";
import { formatDateOnlyInTimezone, normalizeDateOnlyValue } from "@shared/date";
import type {
  KanbanItemData,
  KanbanStatus,
  CurriculumIndex,
  Course,
  Track,
} from "@shared/types";
import { Loader2, ClipboardList } from "lucide-react";

type DashboardContentProps = {
  selectedTrackId: string;
  activeTracks: Track[];
  onStatsChange?: (stats: {
    pct: number;
    completed: number;
    inProgress: number;
    total: number;
    hasRoadmap: boolean;
  }) => void;
};

const getCurriculumItemKey = (courseId: string | undefined, itemId: string) =>
  `${courseId ?? ""}::${itemId}`;

export default function DashboardContent({
  selectedTrackId,
  activeTracks,
  onStatsChange,
}: DashboardContentProps) {
  const { user } = useAuth({ redirectOnUnauthenticated: false });
  const [mergedCurriculum, setMergedCurriculum] =
    useState<CurriculumIndex | null>(null);
  const [editItem, setEditItem] = useState<KanbanItemData | null>(null);
  const [curriculumLoading, setCurriculumLoading] = useState(false);
  const [statusErrorMsg, setStatusErrorMsg] = useState<string | null>(null);

  const selectedTrack = useMemo(
    () => activeTracks.find(t => t.id === selectedTrackId) || null,
    [activeTracks, selectedTrackId]
  );

  // Fetch & merge curriculum data for the selected track
  useEffect(() => {
    if (!selectedTrack) return;
    let cancelled = false;
    setCurriculumLoading(true);

    const targetCourses = selectedTrack.courseIds
      .map(id => COURSES.find(c => c.id === id))
      .filter((c): c is Course => !!c && !c.disabled);

    Promise.all(
      targetCourses.map(async course => {
        try {
          return {
            courseId: course.id,
            curriculum: await fetchCurriculum(course),
          };
        } catch {
          return null;
        }
      })
    ).then(results => {
      if (cancelled) return;
      const valid = results.filter(
        (
          c
        ): c is {
          courseId: string;
          curriculum: CurriculumIndex;
        } => c !== null
      );
      if (valid.length === 0) {
        setMergedCurriculum(null);
        setCurriculumLoading(false);
        return;
      }

      const mergedChapters = valid.flatMap(({ courseId, curriculum }) =>
        (curriculum.chapters || []).map(chapter => ({
          ...chapter,
          courseId,
          title: `${curriculum.title} :: ${chapter.title}`,
        }))
      );

      setMergedCurriculum({
        curriculumId: selectedTrack.id,
        title: selectedTrack.title,
        chapters: mergedChapters,
      });
      setCurriculumLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [selectedTrack]);

  // tRPC
  const utils = trpc.useUtils();

  // ロードマップ存在チェック
  const roadmapQuery = trpc.roadmap.getByTrack.useQuery(
    { trackId: selectedTrackId },
    { enabled: !!selectedTrackId && !!user }
  );

  const hasRoadmap = !!roadmapQuery.data;

  // トラック単位で看板アイテムを取得
  const kanbanQuery = trpc.dashboard.getItemsByTrack.useQuery(
    { trackId: selectedTrackId },
    { enabled: !!selectedTrackId && !!user && hasRoadmap }
  );

  const updateStatusMutation = trpc.dashboard.updateStatus.useMutation();
  const updateItemMutation = trpc.dashboard.updateItem.useMutation({
    onSuccess: () =>
      utils.dashboard.getItemsByTrack.invalidate({ trackId: selectedTrackId }),
  });

  // Map DB items to display items with chapter info
  const kanbanItems: KanbanItemData[] = useMemo(() => {
    if (!kanbanQuery.data || !mergedCurriculum) return [];

    const chapterMap = new Map<string, string>();
    const assignmentMap = new Map<string, boolean>();
    const prRequiredMap = new Map<string, boolean>();
    mergedCurriculum.chapters.forEach(ch => {
      (ch.items || []).forEach(item => {
        const itemKey = getCurriculumItemKey(ch.courseId, item.id);
        chapterMap.set(itemKey, ch.title);
        assignmentMap.set(itemKey, item.hasAssignment || false);
        prRequiredMap.set(
          itemKey,
          (item.prRequired ?? item.hasAssignment) || false
        );
      });
    });

    return kanbanQuery.data.map(item => {
      const itemKey = getCurriculumItemKey(item.courseId, item.itemId);
      return {
        id: item.id,
        userId: item.userId,
        courseId: item.courseId,
        trackId: item.trackId,
        chapterId: item.chapterId,
        itemId: item.itemId,
        itemTitle: item.itemTitle,
        status: item.status as KanbanStatus,
        sortOrder: item.sortOrder,
        dueDate: normalizeDateOnlyValue(item.dueDate) ?? null,
        completedAt: normalizeDateOnlyValue(item.completedAt) ?? null,
        prUrl: item.prUrl,
        chapterTitle: chapterMap.get(itemKey),
        hasAssignment: Boolean(
          item.hasAssignment ?? assignmentMap.get(itemKey)
        ),
        prRequired: Boolean(
          item.prRequired ??
            prRequiredMap.get(itemKey) ??
            assignmentMap.get(itemKey)
        ),
      };
    });
  }, [kanbanQuery.data, mergedCurriculum]);

  const handleStatusChange = useCallback(
    async (
      itemIds: number[],
      status: KanbanStatus,
      sortOrders: { id: number; sortOrder: number }[]
    ): Promise<boolean> => {
      try {
        setStatusErrorMsg(null);
        const shouldStampCompletedAt =
          status === "completed" &&
          itemIds.some(itemId => {
            const currentItem = kanbanItems.find(item => item.id === itemId);
            return currentItem?.status !== "completed";
          });
        const result = await updateStatusMutation.mutateAsync({
          itemIds,
          status,
          sortOrders,
          ...(shouldStampCompletedAt
            ? { completedAt: formatDateOnlyInTimezone() }
            : {}),
        });

        if (!result.success) {
          const missing = result.validationError?.missingFields || [];
          const invalid = result.validationError?.invalidFields || [];
          const hints: string[] = [];
          if (missing.includes("completedAt")) hints.push("完了日");
          if (missing.includes("prUrl")) hints.push("PR URL");
          if (invalid.includes("prUrl")) hints.push("有効なPR URL");

          setStatusErrorMsg(
            hints.length > 0
              ? `完了条件を満たしていません: ${hints.join(" / ")}`
              : "完了条件を満たしていません。カード詳細を確認してください。"
          );

          const targetId = result.validationError?.itemId ?? itemIds[0];
          const targetItem = kanbanItems.find(item => item.id === targetId);
          if (targetItem) {
            setEditItem(targetItem);
          }
          return false;
        }

        await utils.dashboard.getItemsByTrack.invalidate({
          trackId: selectedTrackId,
        });
        return true;
      } catch (error) {
        setStatusErrorMsg(
          error instanceof Error
            ? error.message
            : "ステータス更新に失敗しました。"
        );
        return false;
      }
    },
    [
      updateStatusMutation,
      kanbanItems,
      selectedTrackId,
      utils.dashboard.getItemsByTrack,
    ]
  );

  const handleCardClick = useCallback((item: KanbanItemData) => {
    setEditItem(item);
  }, []);

  const handleSaveItem = useCallback(
    async (
      id: number,
      data: {
        dueDate?: string | null;
        completedAt?: string | null;
        prUrl?: string | null;
      }
    ) => {
      try {
        setStatusErrorMsg(null);
        const result = await updateItemMutation.mutateAsync({ id, ...data });
        if (!result.success) {
          const missing = result.validationError?.missingFields || [];
          const invalid = result.validationError?.invalidFields || [];
          const hints: string[] = [];
          if (missing.includes("completedAt")) hints.push("完了日");
          if (missing.includes("prUrl")) hints.push("PR URL");
          if (invalid.includes("prUrl")) hints.push("有効なPR URL");
          setStatusErrorMsg(
            hints.length > 0
              ? `保存条件を満たしていません: ${hints.join(" / ")}`
              : "保存条件を満たしていません。入力内容を確認してください。"
          );
        }
      } catch (error) {
        setStatusErrorMsg(
          error instanceof Error ? error.message : "カード更新に失敗しました。"
        );
      }
    },
    [updateItemMutation]
  );

  // Progress stats
  const stats = useMemo(() => {
    const total = kanbanItems.length;
    const completed = kanbanItems.filter(i => i.status === "completed").length;
    const inProgress = kanbanItems.filter(
      i => i.status === "in_progress"
    ).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, pct };
  }, [kanbanItems]);

  useEffect(() => {
    onStatsChange?.({ ...stats, hasRoadmap });
  }, [hasRoadmap, onStatsChange, stats]);

  const isLoading = roadmapQuery.isLoading || curriculumLoading;
  const loadErrorMsg = roadmapQuery.isError
    ? "ロードマップの取得に失敗しました。時間をおいて再試行してください。"
    : kanbanQuery.isError
      ? "ダッシュボード項目の取得に失敗しました。時間をおいて再試行してください。"
      : null;

  if (!user) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto" />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            読み込み中...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="py-1">
      {/* Progress bar (only when roadmap exists) */}
      {hasRoadmap && (
        <div className="mb-3">
          <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-500"
              style={{ width: `${stats.pct}%` }}
            />
          </div>
        </div>
      )}

      {statusErrorMsg && (
        <div className="mb-3 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {statusErrorMsg}
        </div>
      )}

      {/* Main content */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center space-y-3">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              読み込み中...
            </p>
          </div>
        </div>
      ) : loadErrorMsg ? (
        <div className="flex items-center justify-center min-h-[300px] px-4">
          <div className="max-w-md rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
            {loadErrorMsg}
          </div>
        </div>
      ) : !hasRoadmap ? (
        /* ロードマップ未作成の空状態 */
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="text-center max-w-md mx-auto p-8">
            <div className="w-20 h-20 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center mx-auto mb-6">
              <ClipboardList
                size={40}
                className="text-indigo-400 dark:text-indigo-500"
              />
            </div>
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-3">
              ロードマップが未作成です
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              進捗管理を始めるには、ホーム画面から「ロードマップを作成する」を開き、共通基礎コースの学習計画をダッシュボードに反映してください。
            </p>
          </div>
        </div>
      ) : kanbanQuery.isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center space-y-3">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              読み込み中...
            </p>
          </div>
        </div>
      ) : (
        <KanbanBoard
          items={kanbanItems}
          onStatusChange={handleStatusChange}
          onCardClick={handleCardClick}
          columnMaxHeightClass="max-h-[calc(100vh-250px)]"
        />
      )}

      <KanbanCardEditDialog
        item={editItem}
        isOpen={!!editItem}
        onClose={() => setEditItem(null)}
        onSave={handleSaveItem}
      />
    </div>
  );
}
