import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  ViewState,
  Course,
  CurriculumIndex,
  CurriculumItem,
  KanbanStatus,
} from "@/../../shared/types";
import { fetchCurriculum, fetchMarkdown } from "@/lib/github";
import SelectScreen from "@/components/SelectScreen";
import Sidebar from "@/components/Sidebar";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import AccountPopup from "@/components/AccountPopup";
import { LoadingOverlay } from "@/components/ui/loading-overlay";
import {
  Menu,
  AlertTriangle,
  Check,
  Circle,
  Clock,
  ArrowRight,
  ArrowLeft,
  LayoutDashboard,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { TRPCClientError } from "@trpc/client";
import { useDashboardModal } from "@/contexts/DashboardModalContext";
import { formatDateOnlyInTimezone } from "@shared/date";
import {
  type LocalProgressState,
  getTrackCourseProgress,
  parseLocalProgressState,
  setTrackCourseProgress,
  updateTrackCourseItemStatus,
} from "@shared/localProgress";

const STORAGE_KEY = "curriculum_app_progress";
const STORAGE_VERSION_KEY = "curriculum_app_progress_version";
const STORAGE_VERSION = "foundation-reset-2026-03";
const DEPRECATED_STORAGE_KEYS = [
  "curriculum_app_local_progress",
  "curriculum_app_legacy_progress",
] as const;
const THEME_KEY = "curriculum_app_theme";

const readStoredProgressState = (storageKey: string): LocalProgressState => {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return {};

  try {
    return parseLocalProgressState(JSON.parse(saved));
  } catch {
    return {};
  }
};

import { isValidHttpUrl } from "@shared/url";

const isNotFoundTrpcError = (error: unknown): boolean =>
  error instanceof TRPCClientError && error.data?.code === "NOT_FOUND";

export default function Home() {
  const { user, logout, isAuthenticated, loading } = useAuth({
    redirectOnUnauthenticated: true,
  });
  const [, setLocation] = useLocation();
  const { openDashboard } = useDashboardModal();
  const [view, setView] = useState<ViewState>(ViewState.SELECT);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [curriculum, setCurriculum] = useState<CurriculumIndex | null>(null);
  const [currentItem, setCurrentItem] = useState<CurriculumItem | null>(null);
  const [markdownContent, setMarkdownContent] = useState<string>("");

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isCourseLoading, setIsCourseLoading] = useState(false);
  const [loadingCourse, setLoadingCourse] = useState<Course | null>(null);
  const courseLoadingRef = useRef(false);
  const [isCompletionDialogOpen, setIsCompletionDialogOpen] = useState(false);
  const [completionDate, setCompletionDate] = useState(() =>
    formatDateOnlyInTimezone()
  );
  const [completionPrUrl, setCompletionPrUrl] = useState("");

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) return saved === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const [progress, setProgress] = useState<LocalProgressState>(() =>
    readStoredProgressState(STORAGE_KEY)
  );

  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);

  // tRPC クエリ
  const utils = trpc.useUtils();
  const dashboardItemsQuery = trpc.dashboard.getItemsByTrack.useQuery(
    { trackId: selectedTrackId ?? "" },
    {
      enabled: !!selectedTrackId && !!user && view === ViewState.MAIN,
    }
  );

  const updateStatusMutation =
    trpc.dashboard.updateStatusByCurriculumKey.useMutation();

  const displayProgress = progress;

  useEffect(() => {
    if (localStorage.getItem(STORAGE_VERSION_KEY) === STORAGE_VERSION) {
      return;
    }

    localStorage.removeItem(STORAGE_KEY);
    DEPRECATED_STORAGE_KEYS.forEach(key => localStorage.removeItem(key));
    localStorage.setItem(STORAGE_VERSION_KEY, STORAGE_VERSION);
    setProgress({});
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }, [progress]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, isDarkMode ? "dark" : "light");
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (!selectedCourse || !selectedTrackId || !dashboardItemsQuery.data)
      return;
    const statusMap: Record<string, KanbanStatus> = {};
    for (const item of dashboardItemsQuery.data) {
      if (
        item.courseId === selectedCourse.id &&
        item.trackId === selectedTrackId
      ) {
        statusMap[item.itemId] = item.status;
      }
    }
    if (Object.keys(statusMap).length === 0) return;
    setProgress(prev =>
      setTrackCourseProgress(
        prev,
        selectedTrackId,
        selectedCourse.id,
        statusMap
      )
    );
  }, [dashboardItemsQuery.data, selectedCourse, selectedTrackId]);

  const flatItems = useMemo(() => {
    if (!curriculum || !curriculum.chapters) return [];
    return curriculum.chapters.flatMap(c => c.items || []);
  }, [curriculum]);

  const currentIndex = useMemo(() => {
    if (!currentItem || flatItems.length === 0) return -1;
    return flatItems.findIndex(item => item.id === currentItem.id);
  }, [currentItem, flatItems]);

  const currentItemStatus: KanbanStatus = useMemo(() => {
    if (!selectedCourse || !currentItem) return "not_started";
    return (
      getTrackCourseProgress(
        displayProgress,
        selectedTrackId,
        selectedCourse.id
      )[currentItem.id] || "not_started"
    );
  }, [currentItem, displayProgress, selectedCourse, selectedTrackId]);

  const currentKanbanItem = useMemo(() => {
    if (!selectedCourse || !currentItem || !dashboardItemsQuery.data)
      return null;
    return (
      dashboardItemsQuery.data.find(
        item =>
          item.courseId === selectedCourse.id &&
          item.itemId === currentItem.id &&
          (!selectedTrackId || item.trackId === selectedTrackId)
      ) || null
    );
  }, [selectedCourse, currentItem, dashboardItemsQuery.data, selectedTrackId]);

  const isCurrentItemPrRequired = useMemo(() => {
    if (currentKanbanItem) {
      return (
        Boolean(currentKanbanItem.prRequired) ||
        Boolean(currentKanbanItem.hasAssignment)
      );
    }
    if (!currentItem) return false;
    return Boolean(currentItem.prRequired ?? currentItem.hasAssignment);
  }, [currentKanbanItem, currentItem]);

  const isLastItem = currentIndex === flatItems.length - 1;
  const isCompletionActionPending = updateStatusMutation.isPending;

  const applyStatusLocally = useCallback(
    (
      trackId: string | null,
      courseId: string,
      itemId: string,
      status: KanbanStatus
    ) => {
      setProgress(prev =>
        updateTrackCourseItemStatus(prev, trackId, courseId, itemId, status)
      );
    },
    []
  );

  const handleSelectCourse = useCallback(
    async ({ trackId, course }: { trackId: string; course: Course }) => {
      if (courseLoadingRef.current) return;

      courseLoadingRef.current = true;
      setIsCourseLoading(true);
      setLoadingCourse(course);
      setIsCompletionDialogOpen(false);
      setErrorMsg(null);
      try {
        setSelectedTrackId(trackId);
        const data = await fetchCurriculum(course);

        let itemStatuses = getTrackCourseProgress(progress, trackId, course.id);

        if (user && trackId) {
          try {
            const items = await utils.dashboard.getItemsByTrack.fetch({
              trackId,
            });
            const serverStatuses: Record<string, KanbanStatus> = {};
            for (const item of items) {
              if (item.courseId === course.id) {
                serverStatuses[item.itemId] = item.status;
              }
            }
            if (Object.keys(serverStatuses).length > 0) {
              itemStatuses = serverStatuses;
              setProgress(prev =>
                setTrackCourseProgress(prev, trackId, course.id, serverStatuses)
              );
            }
          } catch (error) {
            console.warn("[Progress] Failed to fetch server progress:", error);
          }
        }

        setCurriculum(data);
        setSelectedCourse(course);
        setView(ViewState.MAIN);
        setIsSidebarOpen(window.innerWidth >= 1024);

        // 進捗に基づいて次に開く項目を決定（完了した章の次の未完了項目から開始）
        if (data.chapters && data.chapters.length > 0) {
          let targetItem: CurriculumItem | null = null;

          // 全章をループして、最初の未完了項目を探す
          for (const chapter of data.chapters) {
            for (const item of chapter.items || []) {
              if (itemStatuses[item.id] !== "completed") {
                targetItem = item;
                break;
              }
            }
            if (targetItem) break;
          }

          // 全て完了している場合は最初の項目を開く
          if (!targetItem) {
            targetItem = data.chapters[0].items?.[0] || null;
          }

          if (targetItem) {
            setCurrentItem(targetItem);
            setMarkdownContent("");
            const content = await fetchMarkdown(course, targetItem.path);
            setMarkdownContent(content);

            // ダッシュボード機能の実装後に統合予定
          }
        }
      } catch (error) {
        setErrorMsg(
          error instanceof Error ? error.message : "Failed to load course"
        );
      } finally {
        courseLoadingRef.current = false;
        setIsCourseLoading(false);
        setLoadingCourse(null);
      }
    },
    [progress, user, utils]
  );

  const handleSelectItem = useCallback(
    async (item: CurriculumItem) => {
      if (!selectedCourse || !curriculum) return;

      setErrorMsg(null);
      setCurrentItem(prev => {
        if (prev?.id === item.id) return prev;
        return item;
      });
      setMarkdownContent("");
      try {
        const content = await fetchMarkdown(selectedCourse, item.path);
        setMarkdownContent(content);
        window.scrollTo({ top: 0, behavior: "smooth" });

        // ユーザーがログインしている場合、進捗を記録
        // ダッシュボード機能の実装後に統合予定
      } catch (error) {
        setErrorMsg(
          error instanceof Error ? error.message : "Failed to load item"
        );
      }
    },
    [selectedCourse, curriculum, user]
  );

  const handleStatusChange = useCallback(
    async (newStatus: KanbanStatus) => {
      if (!selectedCourse || !currentItem) return;
      setIsStatusDropdownOpen(false);

      try {
        if (!selectedTrackId || !user) {
          applyStatusLocally(
            selectedTrackId,
            selectedCourse.id,
            currentItem.id,
            newStatus
          );
          return;
        }

        if (newStatus === "completed") {
          const defaultCompletedAt = formatDateOnlyInTimezone();
          const defaultPrUrl = currentKanbanItem?.prUrl?.trim() || "";

          if (isCurrentItemPrRequired && !defaultPrUrl) {
            setCompletionDate(defaultCompletedAt);
            setCompletionPrUrl("");
            setIsCompletionDialogOpen(true);
            return;
          }

          const result = await updateStatusMutation.mutateAsync({
            trackId: selectedTrackId,
            courseId: selectedCourse.id,
            itemId: currentItem.id,
            status: "completed",
            completedAt: defaultCompletedAt,
            ...(defaultPrUrl ? { prUrl: defaultPrUrl } : {}),
          });

          if (result.success) {
            applyStatusLocally(
              selectedTrackId,
              selectedCourse.id,
              currentItem.id,
              "completed"
            );
            await utils.dashboard.getItemsByTrack.invalidate({
              trackId: selectedTrackId,
            });
          } else {
            setErrorMsg("完了条件を満たしていないため更新できません。");
            if (result.validationError) {
              setCompletionDate(defaultCompletedAt);
              setCompletionPrUrl(defaultPrUrl);
              setIsCompletionDialogOpen(true);
            }
          }
          return;
        }

        const result = await updateStatusMutation.mutateAsync({
          trackId: selectedTrackId,
          courseId: selectedCourse.id,
          itemId: currentItem.id,
          status: newStatus,
        });

        if (result.success) {
          applyStatusLocally(
            selectedTrackId,
            selectedCourse.id,
            currentItem.id,
            newStatus
          );
          await utils.dashboard.getItemsByTrack.invalidate({
            trackId: selectedTrackId,
          });
        } else {
          setErrorMsg("ステータスの更新に失敗しました。");
        }
      } catch (error) {
        if (isNotFoundTrpcError(error)) {
          applyStatusLocally(
            selectedTrackId,
            selectedCourse.id,
            currentItem.id,
            newStatus
          );
          setIsCompletionDialogOpen(false);
          setErrorMsg(
            "ダッシュボード記録が未作成のため、ローカル進捗として記録しました。"
          );
          return;
        }
        setErrorMsg(
          error instanceof Error ? error.message : "進捗更新に失敗しました。"
        );
      }
    },
    [
      selectedCourse,
      currentItem,
      selectedTrackId,
      user,
      applyStatusLocally,
      updateStatusMutation,
      utils.dashboard.getItemsByTrack,
      currentKanbanItem,
      isCurrentItemPrRequired,
    ]
  );

  const handleSubmitCompletionDialog = useCallback(async () => {
    if (!selectedCourse || !currentItem || !selectedTrackId) return;
    if (!completionDate) {
      setErrorMsg("完了日を入力してください。");
      return;
    }
    if (isCurrentItemPrRequired && !completionPrUrl.trim()) {
      setErrorMsg("課題ありの項目は PR URL が必須です。");
      return;
    }
    if (completionPrUrl.trim() && !isValidHttpUrl(completionPrUrl.trim())) {
      setErrorMsg("PR URL は http/https の有効なURLを入力してください。");
      return;
    }

    try {
      const result = await updateStatusMutation.mutateAsync({
        trackId: selectedTrackId,
        courseId: selectedCourse.id,
        itemId: currentItem.id,
        status: "completed",
        completedAt: completionDate,
        prUrl: completionPrUrl.trim() || null,
      });

      if (result.success) {
        applyStatusLocally(
          selectedTrackId,
          selectedCourse.id,
          currentItem.id,
          "completed"
        );
        setIsCompletionDialogOpen(false);
        setErrorMsg(null);
        await utils.dashboard.getItemsByTrack.invalidate({
          trackId: selectedTrackId,
        });
        return;
      }

      setErrorMsg(
        "完了条件を満たしていないため更新できません。入力内容を確認してください。"
      );
    } catch (error) {
      if (isNotFoundTrpcError(error)) {
        applyStatusLocally(
          selectedTrackId,
          selectedCourse.id,
          currentItem.id,
          "completed"
        );
        setIsCompletionDialogOpen(false);
        setErrorMsg(
          "ダッシュボード記録が未作成のため、ローカル進捗として記録しました。"
        );
        return;
      }
      setErrorMsg(
        error instanceof Error ? error.message : "進捗更新に失敗しました。"
      );
    }
  }, [
    selectedCourse,
    currentItem,
    selectedTrackId,
    completionDate,
    completionPrUrl,
    isCurrentItemPrRequired,
    updateStatusMutation,
    applyStatusLocally,
    utils.dashboard.getItemsByTrack,
  ]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      handleSelectItem(flatItems[currentIndex - 1]);
    }
  }, [currentIndex, flatItems, handleSelectItem]);

  const handleNext = useCallback(() => {
    if (currentIndex < flatItems.length - 1) {
      handleSelectItem(flatItems[currentIndex + 1]);
    }
  }, [currentIndex, flatItems, handleSelectItem]);

  const handleInternalLinkClick = useCallback(
    (relativePath: string) => {
      if (!currentItem || !selectedCourse) return;

      try {
        const baseUrl = new URL(`http://dummy/${currentItem.path}`);
        const resolvedUrl = new URL(relativePath, baseUrl);
        const resolvedPath = resolvedUrl.pathname.slice(1);
        const targetItem = flatItems.find(i => i.path === resolvedPath);

        if (targetItem) {
          handleSelectItem(targetItem);
        } else {
          console.warn(`Link target not found in curriculum: ${resolvedPath}`);
        }
      } catch (e) {
        console.error("Path resolution failed", e);
      }
    },
    [currentItem, selectedCourse, flatItems, handleSelectItem]
  );

  const handleBack = useCallback(() => {
    setView(ViewState.SELECT);
    setSelectedCourse(null);
    setSelectedTrackId(null);
    setCurriculum(null);
    setCurrentItem(null);
    setMarkdownContent("");
    setErrorMsg(null);
    setIsSidebarOpen(false);
    setIsCompletionDialogOpen(false);
  }, []);

  const handleLogout = useCallback(async () => {
    await logout();
    setView(ViewState.SELECT);
    setSelectedCourse(null);
    setSelectedTrackId(null);
    setCurriculum(null);
    setCurrentItem(null);
    setMarkdownContent("");
    setErrorMsg(null);
    setIsSidebarOpen(false);
    setIsCompletionDialogOpen(false);
  }, [logout]);

  const handleOpenAdminDashboard = useCallback(() => {
    setLocation("/admin/dashboard");
  }, [setLocation]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (courseLoadingRef.current) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "b") {
        e.preventDefault();
        setIsSidebarOpen(prev => !prev);
      }
      if (
        view === ViewState.MAIN &&
        ["ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        const target = e.target as HTMLElement;
        if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
        if (e.key === "ArrowLeft") handlePrev();
        else if (e.key === "ArrowRight") handleNext();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [view, handlePrev, handleNext]);

  // ローディング中または未認証時はスピナーを表示
  // （未認証時のリダイレクトは useAuth({ redirectOnUnauthenticated: true }) が処理）
  if (loading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-gray-600 dark:text-gray-400">
            {loading ? "認証確認中..." : "ログイン画面へリダイレクト中..."}
          </p>
        </div>
      </div>
    );
  }

  if (view === ViewState.SELECT) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
        {errorMsg && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 w-[min(42rem,calc(100%-2rem))]">
            <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex gap-3 shadow-lg">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <p className="text-red-800 dark:text-red-200">{errorMsg}</p>
            </div>
          </div>
        )}

        <SelectScreen
          onSelectCourse={handleSelectCourse}
          progress={displayProgress}
          isBusy={isCourseLoading}
          busyCourseId={loadingCourse?.id}
          user={user}
          onLogout={handleLogout}
          isDarkMode={isDarkMode}
          onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
          onOpenAdminDashboard={handleOpenAdminDashboard}
        />

        <LoadingOverlay
          open={isCourseLoading}
          title="プログラムを読み込み中..."
          description={
            loadingCourse
              ? `${loadingCourse.title} を取得しています`
              : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-100 dark:bg-gray-900 overflow-hidden font-sans transition-colors">
      <div
        className={`fixed inset-0 bg-black/40 z-30 transition-opacity duration-300 lg:hidden ${isSidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={() => setIsSidebarOpen(false)}
      />

      <div
        className={`fixed lg:relative z-40 h-full flex-shrink-0 overflow-hidden transition-all duration-300 ease-in-out ${
          isSidebarOpen
            ? "translate-x-0 w-72 lg:w-80 pointer-events-auto"
            : "-translate-x-full w-0 pointer-events-none"
        }`}
      >
        {selectedCourse && curriculum && (
          <Sidebar
            curriculum={curriculum}
            currentItem={currentItem}
            onSelectItem={handleSelectItem}
            onToggleSidebar={() => setIsSidebarOpen(prev => !prev)}
            onClose={() => setIsSidebarOpen(false)}
            itemStatuses={getTrackCourseProgress(
              displayProgress,
              selectedTrackId,
              selectedCourse.id
            )}
          />
        )}
      </div>

      <div className="flex-1 flex flex-col h-full min-w-0 bg-gray-100 dark:bg-gray-900 transition-colors relative">
        <header className="h-14 lg:h-16 bg-white dark:bg-gray-800 border-b border-gray-300 dark:border-gray-700 flex items-center justify-between px-3 lg:px-6 flex-shrink-0 z-20 transition-colors shadow-sm">
          <div className="flex items-center gap-1.5 lg:gap-2 overflow-hidden">
            {!isSidebarOpen && (
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 -ml-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-600 dark:text-gray-400 transition-colors"
                aria-label="サイドバーを開く"
                title="サイドバーを開く"
              >
                <Menu size={22} />
              </button>
            )}
            <button
              onClick={handleBack}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-600 dark:text-gray-400 transition-colors"
              aria-label="ロードマップ一覧に戻る"
              title="ロードマップ一覧に戻る"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] text-gray-500 dark:text-gray-500 font-bold uppercase truncate hidden sm:block">
                {selectedCourse?.title}
              </span>
              <h1 className="font-bold text-gray-800 dark:text-gray-100 truncate text-sm lg:text-base leading-tight">
                {currentItem?.title || "コンテンツ"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 lg:gap-3">
            {selectedCourse && currentItem && (
              <div className="relative">
                <button
                  onClick={() => setIsStatusDropdownOpen(prev => !prev)}
                  disabled={isCompletionActionPending}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 lg:px-4 lg:py-2 rounded-lg transition-all border
                    ${
                      currentItemStatus === "completed"
                        ? "bg-green-600 text-white border-transparent hover:bg-green-700 shadow-md"
                        : currentItemStatus === "in_progress"
                          ? "bg-indigo-600 text-white border-transparent hover:bg-indigo-700 shadow-md"
                          : "bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-300 dark:border-gray-700 hover:border-gray-400 dark:hover:border-gray-600 shadow-sm"
                    }
                    ${isCompletionActionPending ? "opacity-70 cursor-not-allowed" : ""}
                  `}
                >
                  {currentItemStatus === "completed" ? (
                    <Check size={16} strokeWidth={3} />
                  ) : currentItemStatus === "in_progress" ? (
                    <Clock size={16} />
                  ) : (
                    <Circle size={16} />
                  )}
                  <span className="font-bold text-xs lg:text-sm hidden sm:inline">
                    {currentItemStatus === "completed"
                      ? "完了"
                      : currentItemStatus === "in_progress"
                        ? "進行中"
                        : "未着手"}
                  </span>
                  <ChevronDown size={14} className="hidden sm:block" />
                </button>

                {isStatusDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setIsStatusDropdownOpen(false)}
                    />
                    <div className="absolute right-0 top-full mt-1 z-40 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl py-1 min-w-[140px]">
                      {[
                        {
                          status: "not_started" as const,
                          label: "未着手",
                          icon: <Circle size={14} />,
                          color: "text-gray-500",
                        },
                        {
                          status: "in_progress" as const,
                          label: "進行中",
                          icon: <Clock size={14} />,
                          color: "text-indigo-600 dark:text-indigo-400",
                        },
                        {
                          status: "completed" as const,
                          label: "完了",
                          icon: <Check size={14} strokeWidth={3} />,
                          color: "text-green-600 dark:text-green-400",
                        },
                      ].map(({ status, label, icon, color }) => (
                        <button
                          key={status}
                          onClick={() => handleStatusChange(status)}
                          disabled={
                            isCompletionActionPending ||
                            status === currentItemStatus
                          }
                          className={`w-full flex items-center gap-2 px-3 py-2 text-sm transition-colors
                            ${
                              status === currentItemStatus
                                ? "bg-gray-100 dark:bg-gray-700 font-bold"
                                : "hover:bg-gray-50 dark:hover:bg-gray-700/50"
                            }
                            ${isCompletionActionPending ? "opacity-50 cursor-not-allowed" : ""}
                          `}
                        >
                          <span className={color}>{icon}</span>
                          <span className="text-gray-700 dark:text-gray-300">
                            {label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            <button
              onClick={openDashboard}
              className="p-2 rounded-lg transition-all flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-indigo-600 dark:hover:text-indigo-400"
              title="進捗ダッシュボード"
            >
              <LayoutDashboard size={20} />
              <span className="font-bold text-sm hidden md:inline">進捗</span>
            </button>

            {user && (
              <AccountPopup
                user={user}
                onLogout={handleLogout}
                disabled={isCourseLoading}
                isDarkMode={isDarkMode}
                onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
              />
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto show-scrollbar bg-gray-100 dark:bg-gray-900 transition-colors">
          <div className="max-w-6xl mx-auto px-4 py-6 lg:px-8 lg:py-8 pb-12">
            {errorMsg && (
              <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex gap-3">
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-red-800 dark:text-red-200">{errorMsg}</p>
              </div>
            )}

            {selectedCourse ? (
              markdownContent ? (
                <>
                  <MarkdownRenderer
                    content={markdownContent}
                    course={selectedCourse}
                    currentPath={currentItem?.path}
                    onLinkClick={handleInternalLinkClick}
                  />
                  <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-between border-t border-gray-300 dark:border-gray-700 pt-8">
                    <button
                      onClick={handlePrev}
                      disabled={currentIndex === 0}
                      className="flex-1 flex items-center gap-3 p-4 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md hover:border-blue-300 dark:hover:border-blue-800 transition-all disabled:opacity-50 disabled:pointer-events-none group"
                    >
                      <div className="p-2 bg-gray-100 dark:bg-gray-700 rounded-lg group-hover:bg-blue-50 dark:group-hover:bg-blue-900/30 transition-colors text-gray-600 dark:text-gray-300">
                        <ArrowLeft size={18} />
                      </div>
                      <div className="text-left min-w-0">
                        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                          Previous
                        </div>
                        <div className="text-sm font-bold text-gray-700 dark:text-gray-200 truncate">
                          {currentIndex > 0
                            ? flatItems[currentIndex - 1].title
                            : "---"}
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={isLastItem ? handleBack : handleNext}
                      className="flex-1 flex items-center justify-end gap-3 p-4 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md hover:border-blue-300 dark:hover:border-blue-800 transition-all group"
                    >
                      <div className="text-right min-w-0">
                        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                          {isLastItem ? "Finish" : "Next"}
                        </div>
                        <div className="text-sm font-bold text-gray-700 dark:text-gray-200 truncate">
                          {isLastItem
                            ? "ロードマップ一覧に戻る"
                            : currentIndex < flatItems.length - 1
                              ? flatItems[currentIndex + 1].title
                              : ""}
                        </div>
                      </div>
                      <div
                        className={`p-2 rounded-lg transition-colors text-gray-600 dark:text-gray-300 ${
                          isLastItem
                            ? "bg-red-50 dark:bg-red-900/20 group-hover:bg-red-100 dark:group-hover:bg-red-900/40 text-red-600 dark:text-red-400"
                            : "bg-gray-100 dark:bg-gray-700 group-hover:bg-blue-50 dark:group-hover:bg-blue-900/30"
                        }`}
                      >
                        {isLastItem ? (
                          <ArrowLeft size={18} />
                        ) : (
                          <ArrowRight size={18} />
                        )}
                      </div>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-6 max-w-3xl mx-auto mt-4">
                  <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-lg w-3/4 animate-pulse"></div>
                  <div className="space-y-3">
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full animate-pulse"></div>
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-5/6 animate-pulse"></div>
                  </div>
                  <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded-2xl w-full mt-8 animate-pulse"></div>
                </div>
              )
            ) : null}
          </div>
        </main>
      </div>

      {isCompletionDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => setIsCompletionDialogOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-700">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                完了記録の入力
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                課題ありの項目は PR URL が必要です。
              </p>
            </div>

            <div className="px-5 py-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                  PR URL
                </label>
                <input
                  type="url"
                  value={completionPrUrl}
                  onChange={e => setCompletionPrUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-800 dark:text-gray-200"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-gray-100 dark:border-gray-700 flex justify-end gap-2">
              <button
                onClick={() => setIsCompletionDialogOpen(false)}
                className="px-4 py-2 text-sm font-bold text-gray-600 dark:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                キャンセル
              </button>
              <button
                onClick={handleSubmitCompletionDialog}
                disabled={isCompletionActionPending}
                className="px-4 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-60"
              >
                保存して完了
              </button>
            </div>
          </div>
        </div>
      )}

      <LoadingOverlay
        open={isCourseLoading}
        title="プログラムを読み込み中..."
        description={
          loadingCourse ? `${loadingCourse.title} を取得しています` : undefined
        }
      />
    </div>
  );
}
