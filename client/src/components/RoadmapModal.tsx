import React, { useMemo, useState } from "react";
import { CurriculumIndex } from "@/../../shared/types";
import {
  X,
  Download,
  Map as MapIcon,
  Calendar,
  RefreshCw,
  Flag,
  BookOpen,
  HelpCircle,
  ShieldPlus,
  LayoutDashboard,
  Loader2,
  CheckCircle,
  ArrowRight,
  ChevronDown,
} from "lucide-react";
import { EstimationGuideModal } from "./EstimationGuideModal";
import { BufferSettingsModal } from "./BufferSettingsModal";
import { trpc } from "@/lib/trpc";
import { useDashboardModal } from "@/contexts/DashboardModalContext";
import { TRPCClientError } from "@trpc/client";
import { formatDateOnlyInTimezone } from "@shared/date";
import { COURSES, getIconComponent } from "@shared/const";

interface RoadmapModalProps {
  isOpen: boolean;
  onClose: () => void;
  curriculum: CurriculumIndex;
  trackId?: string;
}

interface RoadmapItem {
  progressKey: string;
  courseId: string;
  chapterId: string;
  itemId: string;
  chapterTitle: string;
  itemTitle: string;
  minutes: number;
  originalMinutes: number;
  cumulativeMinutes: number;
  completionDate: string;
  isChapterStart: boolean;
  startDateCSV: string;
  endDateCSV: string;
  hasAssignment: boolean;
  prRequired: boolean;
}

type GroupedRoadmapCourse = {
  courseId: string;
  courseTitle: string;
  chapters: Array<{
    chapterId: string;
    chapterTitle: string;
    items: RoadmapItem[];
  }>;
};

type RoadmapSaveErrorPayload = {
  code: string | null;
  errorId: string | null;
  phase: string | null;
  detail: string | null;
};

const getRoadmapItemKey = (courseId: string | undefined, itemId: string) =>
  `${courseId ?? ""}::${itemId}`;

const ROADMAP_SAVE_MESSAGES: Record<string, string> = {
  ROADMAP_SAVE_SCHEMA_MISSING:
    "保存先DBが現行スキーマではありません。\n\n対象のDBに対して `pnpm db:push` を実行してスキーマを反映してください。\n\nそれでも失敗する場合は、エラーIDを添えて確認してください。",
  ROADMAP_SAVE_DB_UNAVAILABLE:
    "データベースに接続できませんでした。しばらくしてから再度お試しください。",
  ROADMAP_SAVE_DB_PERMISSION_DENIED:
    "データベースの書き込み権限が不足しています。管理者にお問い合わせください。",
  ROADMAP_SAVE_DB_READ_ONLY:
    "保存先データベースが読み取り専用です。管理者にお問い合わせください。",
  ROADMAP_SAVE_DUPLICATE_KEY:
    "同一キーのデータ競合が発生しました。再度保存をお試しください。",
  ROADMAP_SAVE_BAD_NULL:
    "保存に必要な値が不足しています。入力内容を確認して再度お試しください。",
  ROADMAP_SAVE_REPLACE_CONFIRM_REQUIRED:
    "既存データの置き換え確認が必要です。確認後に再度実行してください。",
  ROADMAP_SAVE_VALIDATION_FAILED:
    "ロードマップデータに不正な値があります。設定内容を見直して再度お試しください。",
  ROADMAP_SAVE_UNKNOWN_DB_ERROR:
    "ロードマップ保存中にDBエラーが発生しました。時間をおいて再度お試しください。",
};

const parseRoadmapSaveErrorPayload = (
  message: string
): RoadmapSaveErrorPayload => {
  const [rawCode, rawErrorId, rawPhase, rawDetail] = message.split("|");
  const code = rawCode?.trim() || null;
  const errorId = rawErrorId?.trim() || null;
  const phase = rawPhase?.trim() || null;
  const detail = rawDetail?.trim() || null;
  return { code, errorId, phase, detail };
};

const getRoadmapSaveErrorMessage = (error: unknown): string => {
  if (error instanceof TRPCClientError) {
    const { code, errorId, phase, detail } = parseRoadmapSaveErrorPayload(
      error.message
    );
    const message =
      (code ? ROADMAP_SAVE_MESSAGES[code] : null) ||
      ROADMAP_SAVE_MESSAGES.ROADMAP_SAVE_UNKNOWN_DB_ERROR;

    if (errorId && (!code || code === "ROADMAP_SAVE_UNKNOWN_DB_ERROR")) {
      const phaseLine = phase
        ? `
失敗フェーズ: ${phase}`
        : "";
      const detailLine = detail
        ? `
詳細: ${detail}`
        : "";
      return `${message}
エラーID: ${errorId}${phaseLine}${detailLine}`;
    }

    if (code === "ROADMAP_SAVE_SCHEMA_MISSING" && errorId) {
      const phaseLine = phase
        ? `
失敗フェーズ: ${phase}`
        : "";
      const detailLine = detail
        ? `
不足スキーマ: ${detail}`
        : "";
      return `${message}
エラーID: ${errorId}${phaseLine}${detailLine}`;
    }

    return message;
  }

  return "ロードマップの保存に失敗しました。再度お試しください。";
};

export const RoadmapModal: React.FC<RoadmapModalProps> = ({
  isOpen,
  onClose,
  curriculum,
  trackId,
}) => {
  const { openDashboard } = useDashboardModal();
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const saveRoadmapMutation = trpc.roadmap.save.useMutation();
  const [startDate, setStartDate] = useState(() => formatDateOnlyInTimezone());
  const [dailyMinutesInput, setDailyMinutesInput] = useState<string>("60");
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isBufferSettingsOpen, setIsBufferSettingsOpen] = useState(false);

  const buildItemTimes = (
    transformer: (minutes: number) => number = x => x
  ): Record<string, number> => {
    const times: Record<string, number> = {};
    curriculum?.chapters?.forEach(chapter => {
      chapter.items?.forEach(item => {
        times[getRoadmapItemKey(chapter.courseId, item.id)] = transformer(
          item.estimatedMinutes || 0
        );
      });
    });
    return times;
  };

  const [itemTimes, setItemTimes] = useState<Record<string, number>>(() =>
    buildItemTimes()
  );

  const dailyMinutes = parseInt(dailyMinutesInput) || 0;

  const handleResetTimes = () => setItemTimes(buildItemTimes());

  const handleApplyBuffer = (multiplier: number) =>
    setItemTimes(buildItemTimes(mins => Math.round(mins * multiplier)));

  const handleItemTimeChange = (progressKey: string, value: string) => {
    const numValue = parseInt(value);
    if (!Number.isNaN(numValue) && numValue >= 0) {
      setItemTimes(prev => ({ ...prev, [progressKey]: numValue }));
    }
  };

  const roadmapData = useMemo(() => {
    const data: RoadmapItem[] = [];
    let total = 0;

    let start: Date;
    try {
      const [y, m, d] = startDate.split("-").map(Number);
      if (y && m && d) {
        start = new Date(y, m - 1, d);
      } else {
        start = new Date();
      }
    } catch {
      start = new Date();
    }

    const formatFullDate = (date: Date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    };

    const chapters = curriculum?.chapters || [];
    chapters.forEach(chapter => {
      const items = chapter.items || [];
      items.forEach(item => {
        const originalMins = item.estimatedMinutes || 0;
        const itemKey = getRoadmapItemKey(chapter.courseId, item.id);
        const currentMins =
          itemTimes[itemKey] !== undefined ? itemTimes[itemKey] : originalMins;

        const startMins = total;
        total += currentMins;

        let dateStr = "-";
        let startDateCSV = "-";
        let endDateCSV = "-";

        if (dailyMinutes > 0) {
          const startDayIndex = Math.floor(startMins / dailyMinutes);
          const sDate = new Date(start.getTime());
          sDate.setDate(sDate.getDate() + startDayIndex);
          startDateCSV = formatFullDate(sDate);

          const daysRequired = Math.ceil(total / dailyMinutes);
          const endDayIndex = Math.max(0, daysRequired - 1);
          const eDate = new Date(start.getTime());
          eDate.setDate(eDate.getDate() + endDayIndex);
          endDateCSV = formatFullDate(eDate);

          const mo = String(eDate.getMonth() + 1).padStart(2, "0");
          const da = String(eDate.getDate()).padStart(2, "0");
          const dayOfWeek = ["日", "月", "火", "水", "木", "金", "土"][
            eDate.getDay()
          ];
          dateStr = `${mo}/${da} (${dayOfWeek})`;
        }

        data.push({
          progressKey: itemKey,
          courseId: chapter.courseId ?? "",
          chapterId: chapter.id,
          itemId: item.id,
          chapterTitle: chapter.title,
          itemTitle: item.title,
          minutes: currentMins,
          originalMinutes: originalMins,
          cumulativeMinutes: Math.round(total),
          completionDate: dateStr,
          isChapterStart: false,
          startDateCSV,
          endDateCSV,
          hasAssignment: item.hasAssignment || false,
          prRequired: (item.prRequired ?? item.hasAssignment) || false,
        });
      });
    });

    return data;
  }, [curriculum, startDate, dailyMinutes, itemTimes]);

  const groupedCourses = useMemo<GroupedRoadmapCourse[]>(() => {
    const courseMap = new globalThis.Map<string, GroupedRoadmapCourse>();

    roadmapData.forEach(item => {
      const courseId = item.courseId || "unknown";
      const course =
        COURSES.find(candidate => candidate.id === courseId) || null;
      const courseTitle =
        course?.title || item.chapterTitle.split(" :: ")[0] || "プログラム";

      if (!courseMap.has(courseId)) {
        courseMap.set(courseId, {
          courseId,
          courseTitle,
          chapters: [],
        });
      }

      const courseEntry = courseMap.get(courseId)!;
      const rawChapterTitle =
        item.chapterTitle.split(" :: ")[1] || item.chapterTitle;
      let chapterEntry = courseEntry.chapters.find(
        chapter => chapter.chapterId === item.chapterId
      );

      if (!chapterEntry) {
        chapterEntry = {
          chapterId: item.chapterId,
          chapterTitle: rawChapterTitle,
          items: [],
        };
        courseEntry.chapters.push(chapterEntry);
      }

      chapterEntry.items.push(item);
    });

    return Array.from(courseMap.values());
  }, [roadmapData]);

  const totalMinutes =
    roadmapData.length > 0
      ? roadmapData[roadmapData.length - 1].cumulativeMinutes
      : 0;
  const lastDate =
    roadmapData.length > 0
      ? roadmapData[roadmapData.length - 1].completionDate
      : "-";
  const totalDays =
    dailyMinutes > 0 ? Math.ceil(totalMinutes / dailyMinutes) : 0;
  const changedItemsCount = roadmapData.filter(
    item => item.minutes !== item.originalMinutes
  ).length;
  const assignmentCount = roadmapData.filter(item => item.hasAssignment).length;

  const formatTime = (mins: number) => {
    if (mins < 60) return `${mins}分`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}時間${m > 0 ? ` ${m}分` : ""}`;
  };

  const handleDownloadCSV = () => {
    const headers = [
      "No.",
      "章",
      "項目",
      "所要工数(分)",
      "理想開始日",
      "目標完了日",
      "実際の終了日",
      "PR URL(該当する場合)",
    ];
    const rows = roadmapData.map((item, index) => [
      index + 1,
      `"${item.chapterTitle.replace(/"/g, '""')}"`,
      `"${item.itemTitle.replace(/"/g, '""')}"`,
      item.minutes,
      item.startDateCSV,
      item.endDateCSV,
      "",
      "",
    ]);

    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join(
      "\n"
    );
    const blob = new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${curriculum.title}_roadmap.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveToDashboard = async () => {
    if (!trackId || roadmapData.length === 0) return;

    const hasInvalidItem = roadmapData.some(
      row => !row.courseId || !row.chapterId || !row.itemId
    );
    if (hasInvalidItem) {
      alert(
        "ロードマップ保存に必要なコース情報が不足しています。ページを再読み込みして再度お試しください。"
      );
      return;
    }

    setIsSaving(true);
    setSaveSuccess(false);

    const items = roadmapData.map(row => ({
      courseId: row.courseId,
      chapterId: row.chapterId,
      itemId: row.itemId,
      itemTitle: row.itemTitle,
      minutes: row.minutes,
      startDateCsv: row.startDateCSV,
      endDateCsv: row.endDateCSV,
      hasAssignment: row.hasAssignment,
      prRequired: row.prRequired,
    }));

    const saveToDashboard = async (replaceExisting: boolean) => {
      await saveRoadmapMutation.mutateAsync({
        trackId,
        startDate,
        dailyMinutes,
        items,
        replaceExisting,
      });
    };

    const completeAfterSave = () => {
      setSaveSuccess(true);
      setTimeout(() => {
        onClose();
        openDashboard();
      }, 1000);
    };

    try {
      await saveToDashboard(false);
      completeAfterSave();
    } catch (error) {
      if (error instanceof TRPCClientError) {
        const { code } = parseRoadmapSaveErrorPayload(error.message);
        if (code === "ROADMAP_SAVE_REPLACE_CONFIRM_REQUIRED") {
          const shouldReplace = window.confirm(
            "このロードマップはすでにダッシュボードへ反映済みです。\n既存データを削除して、新しいロードマップで置き換えますか？"
          );
          if (!shouldReplace) {
            return;
          }

          try {
            await saveToDashboard(true);
            completeAfterSave();
            return;
          } catch (retryError) {
            console.error("Failed to replace roadmap:", retryError);
            alert(getRoadmapSaveErrorMessage(retryError));
            return;
          }
        }
      }

      console.error("Failed to save roadmap:", error);
      alert(getRoadmapSaveErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md"
        onClick={onClose}
      >
        <div
          className="absolute inset-[8px] sm:inset-[16px] lg:inset-[20px] rounded-[28px] border border-white/10 bg-white dark:border-slate-700/80 dark:bg-slate-950 shadow-2xl overflow-hidden"
          onClick={e => e.stopPropagation()}
        >
          <div className="h-full flex flex-col bg-[linear-gradient(180deg,rgba(248,250,252,0.95),rgba(241,245,249,0.88))] dark:bg-[linear-gradient(180deg,rgba(2,6,23,0.98),rgba(15,23,42,0.96))]">
            <div className="px-5 lg:px-8 py-4 border-b border-slate-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-slate-950/95 backdrop-blur">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500 via-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-sky-500/20 shrink-0">
                    <MapIcon size={22} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-sky-700 dark:text-sky-300">
                      Roadmap Builder
                    </div>
                    <h2 className="mt-1 text-xl lg:text-2xl font-bold text-slate-900 dark:text-white truncate">
                      {curriculum.title}
                    </h2>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={onClose}
                    className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    aria-label="閉じる"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)]">
              <aside className="border-b xl:border-b-0 xl:border-r border-slate-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/80 p-5 lg:p-6 overflow-y-auto">
                <div className="space-y-5">
                  <section className="rounded-[24px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-5 shadow-sm dark:shadow-none">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                      <Calendar size={16} className="text-sky-500" />
                      学習条件
                    </div>

                    <div className="mt-4 space-y-4">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-300 mb-2">
                          開始日
                        </label>
                        <input
                          type="date"
                          value={startDate}
                          onChange={e => setStartDate(e.target.value)}
                          className="w-full rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm font-bold text-slate-800 dark:text-white outline-none focus:border-sky-400 dark:focus:border-sky-500"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <label className="block text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-300">
                            1日の平均学習時間
                          </label>
                          <span className="text-sm font-bold text-slate-800 dark:text-white">
                            {dailyMinutesInput}分
                          </span>
                        </div>
                        <input
                          type="range"
                          min="15"
                          max="300"
                          step="15"
                          value={dailyMinutesInput}
                          onChange={e => setDailyMinutesInput(e.target.value)}
                          className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 accent-sky-600 cursor-pointer"
                        />
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          {["30", "60", "90"].map(value => (
                            <button
                              key={value}
                              onClick={() => setDailyMinutesInput(value)}
                              className={`rounded-xl px-3 py-2 text-xs font-bold border transition-colors ${
                                dailyMinutesInput === value
                                  ? "bg-sky-600 text-white border-sky-600"
                                  : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-100 border-slate-200 dark:border-slate-600 hover:border-sky-300 dark:hover:border-sky-500"
                              }`}
                            >
                              {value}分
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="rounded-[24px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-5 shadow-sm dark:shadow-none">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                        <ShieldPlus size={16} className="text-indigo-500" />
                        調整オプション
                      </div>
                      <span className="text-xs font-bold text-slate-400 dark:text-slate-300">
                        全体 → 個別
                      </span>
                    </div>

                    <div className="mt-4 space-y-3">
                      <button
                        onClick={() => setIsGuideOpen(true)}
                        className="w-full inline-flex items-center justify-between rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 text-sm font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/35 transition-colors"
                      >
                        <span>工数計算のコツ</span>
                        <HelpCircle size={16} />
                      </button>
                      <button
                        onClick={() => setIsBufferSettingsOpen(true)}
                        className="w-full inline-flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-100 hover:border-indigo-300 dark:hover:border-indigo-500 transition-colors"
                      >
                        <span>バッファを設定</span>
                        <ArrowRight size={16} />
                      </button>
                      <button
                        onClick={handleResetTimes}
                        className="w-full inline-flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-100 hover:border-sky-300 dark:hover:border-sky-500 transition-colors"
                      >
                        <span>時間を初期値に戻す</span>
                        <RefreshCw size={16} />
                      </button>
                    </div>
                  </section>

                  <section className="rounded-[24px] border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-sky-600 via-indigo-600 to-violet-700 p-5 text-white shadow-lg shadow-sky-600/20">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-white/70">
                          Summary
                        </div>
                        <div className="mt-1 text-xl font-bold">{lastDate}</div>
                        <div className="text-sm text-white/80">目標完了日</div>
                      </div>
                      <Flag size={20} className="text-white/80" />
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-white/10 px-3 py-3">
                        <div className="text-lg font-bold">
                          {formatTime(totalMinutes)}
                        </div>
                        <div className="text-[11px] text-white/70">
                          総学習時間
                        </div>
                      </div>
                      <div className="rounded-2xl bg-white/10 px-3 py-3">
                        <div className="text-lg font-bold">{totalDays}日</div>
                        <div className="text-[11px] text-white/70">
                          必要日数
                        </div>
                      </div>
                      <div className="rounded-2xl bg-white/10 px-3 py-3">
                        <div className="text-lg font-bold">
                          {changedItemsCount}
                        </div>
                        <div className="text-[11px] text-white/70">
                          個別調整
                        </div>
                      </div>
                      <div className="rounded-2xl bg-white/10 px-3 py-3">
                        <div className="text-lg font-bold">
                          {assignmentCount}
                        </div>
                        <div className="text-[11px] text-white/70">
                          課題あり
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
              </aside>

              <section className="min-h-0 overflow-y-auto p-5 lg:p-6 xl:p-7">
                <div className="mb-5 rounded-[24px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/90 p-4 lg:p-5 shadow-sm">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-300">
                        Roadmap Preview
                      </div>
                      <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                        コースごとの計画を確認
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm">
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-4 py-3">
                        <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-300">
                          Courses
                        </div>
                        <div className="mt-1 font-bold text-slate-900 dark:text-white">
                          {groupedCourses.length}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-4 py-3">
                        <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-300">
                          Items
                        </div>
                        <div className="mt-1 font-bold text-slate-900 dark:text-white">
                          {roadmapData.length}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-4 py-3">
                        <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-300">
                          Pace
                        </div>
                        <div className="mt-1 font-bold text-slate-900 dark:text-white">
                          {dailyMinutes > 0 ? `${dailyMinutes}分/日` : "--"}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-5 pb-24">
                  {groupedCourses.map(courseGroup => {
                    const courseMeta =
                      COURSES.find(
                        course => course.id === courseGroup.courseId
                      ) || null;
                    const CourseIcon = getIconComponent(
                      courseMeta?.icon || "monitor"
                    );
                    const courseMinutes = courseGroup.chapters.reduce(
                      (sum, chapter) =>
                        sum +
                        chapter.items.reduce(
                          (itemSum, item) => itemSum + item.minutes,
                          0
                        ),
                      0
                    );
                    const lastCourseItem =
                      courseGroup.chapters.at(-1)?.items.at(-1) || null;

                    return (
                      <div
                        key={courseGroup.courseId}
                        className="rounded-[28px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/90 shadow-sm overflow-hidden"
                      >
                        <div className="px-5 lg:px-6 py-5 border-b border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80">
                          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                            <div className="flex items-center gap-4 min-w-0">
                              <div
                                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-md shrink-0"
                                style={{
                                  backgroundColor:
                                    courseMeta?.color || "#0f766e",
                                }}
                              >
                                <CourseIcon size={20} />
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                                  {courseGroup.courseTitle}
                                </h3>
                                <div className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                                  {courseGroup.chapters.length}章 /{" "}
                                  {courseGroup.chapters.reduce(
                                    (sum, chapter) =>
                                      sum + chapter.items.length,
                                    0
                                  )}
                                  項目
                                </div>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-3 text-sm">
                              <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-950 px-4 py-3">
                                <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-300">
                                  Course Load
                                </div>
                                <div className="mt-1 font-bold text-slate-900 dark:text-white">
                                  {formatTime(courseMinutes)}
                                </div>
                              </div>
                              <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-950 px-4 py-3">
                                <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-300">
                                  Finish
                                </div>
                                <div className="mt-1 font-bold text-slate-900 dark:text-white">
                                  {lastCourseItem?.completionDate || "-"}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 lg:p-5 space-y-4">
                          {courseGroup.chapters.map(chapter => (
                            <details
                              key={chapter.chapterId}
                              className="group rounded-[22px] border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/65 overflow-hidden"
                              open
                            >
                              <summary className="list-none cursor-pointer px-4 lg:px-5 py-4 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-500 dark:text-slate-300 shrink-0">
                                    <BookOpen size={16} />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 dark:text-white">
                                      {chapter.chapterTitle}
                                    </div>
                                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-300">
                                      {chapter.items.length}項目 /{" "}
                                      {formatTime(
                                        chapter.items.reduce(
                                          (sum, item) => sum + item.minutes,
                                          0
                                        )
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <ChevronDown
                                  size={16}
                                  className="text-slate-400 dark:text-slate-300 transition-transform group-open:rotate-180"
                                />
                              </summary>

                              <div className="px-4 lg:px-5 pb-4 lg:pb-5">
                                <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3">
                                  {chapter.items.map(item => {
                                    const isDiff =
                                      item.minutes !== item.originalMinutes;
                                    return (
                                      <div
                                        key={item.progressKey}
                                        className="rounded-[20px] border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-950 p-4"
                                      >
                                        <div className="flex items-start justify-between gap-3">
                                          <div className="min-w-0">
                                            <div className="font-semibold text-slate-900 dark:text-white leading-relaxed">
                                              {item.itemTitle}
                                            </div>
                                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-bold">
                                              <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-100 px-2.5 py-1">
                                                開始 {item.startDateCSV}
                                              </span>
                                              <span className="rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-200 px-2.5 py-1">
                                                完了 {item.endDateCSV}
                                              </span>
                                              {item.hasAssignment && (
                                                <span className="rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-200 px-2.5 py-1">
                                                  課題あり
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                          <div className="text-right shrink-0">
                                            <div className="text-xs font-bold text-slate-400 dark:text-slate-300 uppercase tracking-[0.24em]">
                                              完了予定
                                            </div>
                                            <div className="mt-1 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                              {item.completionDate}
                                            </div>
                                          </div>
                                        </div>

                                        <div className="mt-4 grid grid-cols-[1fr_auto] gap-3 items-end">
                                          <div>
                                            <label className="block text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-300 mb-2">
                                              目安時間
                                            </label>
                                            <div className="flex items-center gap-2">
                                              <input
                                                type="number"
                                                min="0"
                                                value={item.minutes}
                                                onChange={e =>
                                                  handleItemTimeChange(
                                                    item.progressKey,
                                                    e.target.value
                                                  )
                                                }
                                                className={`w-24 rounded-xl border px-3 py-2.5 text-sm font-bold outline-none bg-slate-50 dark:bg-slate-800 ${
                                                  isDiff
                                                    ? "border-indigo-300 dark:border-indigo-500 text-indigo-700 dark:text-indigo-200"
                                                    : "border-slate-200 dark:border-slate-600 text-slate-700 dark:text-white"
                                                }`}
                                              />
                                              <span className="text-sm text-slate-500 dark:text-slate-300">
                                                分
                                              </span>
                                            </div>
                                          </div>
                                          <div className="text-right">
                                            {isDiff && (
                                              <div className="text-xs text-slate-400 dark:text-slate-300 line-through">
                                                初期値 {item.originalMinutes}分
                                              </div>
                                            )}
                                            <div className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-300">
                                              累積{" "}
                                              {formatTime(
                                                item.cumulativeMinutes
                                              )}
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </details>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            <div className="border-t border-slate-200/80 dark:border-slate-700/80 bg-white/92 dark:bg-slate-950/92 backdrop-blur px-5 lg:px-8 py-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <div className="rounded-full border border-transparent dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-slate-600 dark:text-slate-100 font-bold">
                    目標完了: {lastDate}
                  </div>
                  <div className="rounded-full border border-transparent dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-slate-600 dark:text-slate-100 font-bold">
                    合計: {formatTime(totalMinutes)}
                  </div>
                  <div className="rounded-full border border-transparent dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-slate-600 dark:text-slate-100 font-bold">
                    調整済み: {changedItemsCount}項目
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-3">
                  <button
                    onClick={onClose}
                    className="px-5 py-3 rounded-2xl text-sm font-bold text-slate-600 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    閉じる
                  </button>
                  <button
                    onClick={handleDownloadCSV}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Download size={16} />
                    CSVを書き出す
                  </button>
                  {trackId && (
                    <button
                      onClick={handleSaveToDashboard}
                      disabled={isSaving || saveSuccess || dailyMinutes <= 0}
                      className={`inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold text-white shadow-lg transition-all ${
                        saveSuccess
                          ? "bg-emerald-600"
                          : "bg-sky-600 hover:bg-sky-700 shadow-sky-600/20"
                      } disabled:opacity-70 disabled:cursor-not-allowed`}
                    >
                      {isSaving ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>保存中...</span>
                        </>
                      ) : saveSuccess ? (
                        <>
                          <CheckCircle size={16} />
                          <span>ダッシュボードに反映しました</span>
                        </>
                      ) : (
                        <>
                          <LayoutDashboard size={16} />
                          <span>ダッシュボードに反映</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <EstimationGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />

      <BufferSettingsModal
        isOpen={isBufferSettingsOpen}
        onClose={() => setIsBufferSettingsOpen(false)}
        onApply={handleApplyBuffer}
      />
    </>
  );
};
