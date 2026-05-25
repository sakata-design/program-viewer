import React, { useEffect, useState } from "react";
import { Course, CurriculumIndex, Track } from "@/../../shared/types";
import type { useAuth } from "@/_core/hooks/useAuth";
import { fetchCurriculum } from "@/lib/github";
import { RoadmapModal } from "./RoadmapModal";
import AccountPopup from "./AccountPopup";
import {
  COURSES,
  FOUNDATION_TRACK_ID,
  TRACKS,
  getIconComponent,
} from "@/../../shared/const";
import {
  type LocalProgressState,
  getTrackCourseProgress,
} from "@shared/localProgress";
import {
  ArrowRight,
  CheckCircle,
  LayoutDashboard,
  Loader2,
  Map,
  PlayCircle,
  Shield,
} from "lucide-react";
import { useDashboardModal } from "@/contexts/DashboardModalContext";

type SelectScreenUser = NonNullable<ReturnType<typeof useAuth>["user"]>;

interface SelectScreenProps {
  onSelectCourse: (selection: { trackId: string; course: Course }) => void;
  progress: LocalProgressState;
  isBusy: boolean;
  busyCourseId?: string;
  user: SelectScreenUser | null;
  onLogout: () => void | Promise<void>;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenAdminDashboard: () => void;
}

type CourseStepStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

function getStatusLabel(status: CourseStepStatus): string {
  if (status === "COMPLETED") return "完了";
  if (status === "IN_PROGRESS") return "進行中";
  return "未着手";
}

function formatTime(totalMinutes: number): string {
  if (totalMinutes <= 0) return "--";
  if (totalMinutes < 60) return `${totalMinutes}分`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}時間${minutes > 0 ? ` ${minutes}分` : ""}`;
}

export default function SelectScreen({
  onSelectCourse,
  progress,
  isBusy,
  busyCourseId,
  user,
  onLogout,
  isDarkMode,
  onToggleDarkMode,
  onOpenAdminDashboard,
}: SelectScreenProps) {
  const foundationTrack =
    TRACKS.find(track => track.id === FOUNDATION_TRACK_ID) || TRACKS[0] || null;
  const [roadmapCurriculum, setRoadmapCurriculum] =
    useState<CurriculumIndex | null>(null);
  const [isRoadmapModalOpen, setIsRoadmapModalOpen] = useState(false);
  const [isRoadmapLoading, setIsRoadmapLoading] = useState(false);
  const [courseTotalCounts, setCourseTotalCounts] = useState<
    Record<string, number>
  >({});
  const [courseTotalMinutes, setCourseTotalMinutes] = useState<
    Record<string, number>
  >({});
  const { openDashboard } = useDashboardModal();

  useEffect(() => {
    if (!foundationTrack) return;

    const fetchAllCounts = async () => {
      const counts: Record<string, number> = {};
      const minutes: Record<string, number> = {};
      const targetCourses = foundationTrack.courseIds
        .map(courseId => COURSES.find(course => course.id === courseId))
        .filter((course): course is Course =>
          Boolean(course && !course.disabled)
        );

      await Promise.all(
        targetCourses.map(async course => {
          try {
            const data = await fetchCurriculum(course);
            counts[course.id] = data.chapters.reduce(
              (acc, chapter) => acc + (chapter.items?.length || 0),
              0
            );
            minutes[course.id] = data.chapters.reduce(
              (acc, chapter) =>
                acc +
                (chapter.items?.reduce(
                  (itemAcc, item) => itemAcc + (item.estimatedMinutes || 0),
                  0
                ) || 0),
              0
            );
          } catch (error) {
            console.warn(`Failed to fetch count for ${course.title}`, error);
          }
        })
      );

      setCourseTotalCounts(counts);
      setCourseTotalMinutes(minutes);
    };

    fetchAllCounts();
  }, [foundationTrack]);

  const getCompletedCount = (trackId: string, courseId: string): number =>
    Object.values(getTrackCourseProgress(progress, trackId, courseId)).filter(
      status => status === "completed"
    ).length;

  const handleOpenRoadmap = async (track: Track) => {
    if (isBusy) return;

    setIsRoadmapLoading(true);
    try {
      const targetCourses = track.courseIds
        .map(id => COURSES.find(course => course.id === id))
        .filter((course): course is Course =>
          Boolean(course && !course.disabled)
        );

      const results = await Promise.all(
        targetCourses.map(async course => {
          try {
            return {
              courseId: course.id,
              curriculum: await fetchCurriculum(course),
            };
          } catch (error) {
            console.warn(
              `Failed to fetch curriculum for ${course.title}`,
              error
            );
            return null;
          }
        })
      );

      const validCurriculums = results.filter(
        (result): result is { courseId: string; curriculum: CurriculumIndex } =>
          result !== null
      );

      if (validCurriculums.length === 0) {
        alert("プログラムデータの取得に失敗しました。");
        return;
      }

      const mergedChapters = validCurriculums.flatMap(
        ({ courseId, curriculum }) =>
          (curriculum.chapters || []).map(chapter => ({
            ...chapter,
            title: `${curriculum.title} :: ${chapter.title}`,
            courseId,
          }))
      );

      setRoadmapCurriculum({
        curriculumId: track.id,
        title: track.title,
        description: track.description,
        chapters: mergedChapters,
      });
      setIsRoadmapModalOpen(true);
    } catch (error) {
      console.error("Failed to fetch curriculum:", error);
      alert("予期せぬエラーが発生しました。");
    } finally {
      setIsRoadmapLoading(false);
    }
  };

  const handleCloseRoadmap = () => {
    setIsRoadmapModalOpen(false);
    setRoadmapCurriculum(null);
  };

  if (!foundationTrack) {
    return (
      <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex items-center justify-center p-6">
        <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-8 text-center shadow-sm">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            表示できるロードマップがまだありません。
          </p>
        </div>
      </div>
    );
  }

  const TrackIcon = getIconComponent(foundationTrack.icon);
  const totalCompletedItems = foundationTrack.courseIds.reduce(
    (sum, courseId) => sum + getCompletedCount(foundationTrack.id, courseId),
    0
  );
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.18),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(14,165,233,0.16),_transparent_30%),linear-gradient(180deg,_#f8fafc_0%,_#eef2ff_100%)] dark:bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.16),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(14,165,233,0.12),_transparent_28%),linear-gradient(180deg,_#07111f_0%,_#0b1627_100%)] relative p-6 transition-colors">
      <div className="absolute top-6 right-6 flex items-center gap-1.5 sm:gap-2 z-50">
        <button
          onClick={openDashboard}
          disabled={isBusy}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-800/90 transition-colors disabled:opacity-50 disabled:pointer-events-none"
          title="進捗ダッシュボード"
          aria-label="進捗ダッシュボード"
        >
          <LayoutDashboard size={18} />
          <span className="hidden sm:inline">進捗ダッシュボード</span>
        </button>
        {user?.role === "admin" && (
          <button
            onClick={onOpenAdminDashboard}
            disabled={isBusy}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-slate-800/90 transition-colors disabled:opacity-50 disabled:pointer-events-none"
            title="管理者ダッシュボード"
            aria-label="管理者ダッシュボード"
          >
            <Shield size={18} />
            <span className="hidden sm:inline">管理者ダッシュボード</span>
          </button>
        )}
        {user && (
          <AccountPopup
            user={user}
            onLogout={onLogout}
            disabled={isBusy}
            isDarkMode={isDarkMode}
            onToggleDarkMode={onToggleDarkMode}
          />
        )}
      </div>

      <div className="max-w-[1500px] mx-auto py-8 lg:py-10">
        <div className="rounded-[32px] overflow-hidden border border-white/70 dark:border-slate-700/80 bg-white/85 dark:bg-slate-950/85 shadow-[0_24px_80px_-32px_rgba(15,23,42,0.35)] backdrop-blur">
          <div className="relative px-6 md:px-8 lg:px-10 py-8 lg:py-9 border-b border-gray-200/80 dark:border-slate-700/80">
            <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(15,118,110,0.08),rgba(14,165,233,0.06)_45%,transparent_72%)] dark:bg-[linear-gradient(120deg,rgba(20,184,166,0.12),rgba(14,165,233,0.08)_45%,transparent_72%)] pointer-events-none" />
            <div className="relative flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
              <div className="max-w-3xl">
                <div className="flex items-center gap-3 mb-4">
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg"
                    style={{ backgroundColor: foundationTrack.color }}
                  >
                    <TrackIcon size={26} />
                  </div>
                  <div>
                    <h1 className="text-2xl md:text-4xl font-bold text-gray-900 dark:text-gray-100">
                      共通基礎コース
                    </h1>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  {totalCompletedItems > 0 && (
                    <button
                      onClick={openDashboard}
                      disabled={isBusy}
                      className="inline-flex items-center gap-2 rounded-full border border-gray-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 text-gray-700 dark:text-slate-100 px-5 py-3 text-sm font-bold hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-200 transition-colors disabled:opacity-70 disabled:pointer-events-none"
                    >
                      <LayoutDashboard size={16} />
                      進捗ダッシュボード
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="px-6 md:px-8 lg:px-10 py-7 lg:py-8 bg-gray-50/80 dark:bg-slate-900/55">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-5">
              <div className="group rounded-[28px] border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-5 lg:p-6 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all flex flex-col">
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    <span>Step 1</span>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300">
                    <span>最初に実施</span>
                  </div>
                </div>

                <div className="mt-4 flex items-start justify-between gap-3">
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-md"
                    style={{ backgroundColor: foundationTrack.color }}
                  >
                    {isRoadmapLoading ? (
                      <Loader2 size={20} className="animate-spin" />
                    ) : (
                      <Map size={22} />
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                      1
                    </div>
                    <div className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
                      Action
                    </div>
                  </div>
                </div>

                <div className="mt-5">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-slate-50">
                    ロードマップ作成
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-slate-200 min-h-[44px]">
                    開始日と1日の学習時間を決めて、共通基礎の全体計画を先に作成します。
                  </p>
                </div>

                <div className="mt-5 rounded-2xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-900 p-4">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <div className="text-gray-500 dark:text-slate-300">
                        対象コース
                      </div>
                      <div className="mt-1 font-bold text-gray-800 dark:text-slate-100">
                        {foundationTrack.courseIds.length}件
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-500 dark:text-slate-300">
                        目安作業
                      </div>
                      <div className="mt-1 font-bold text-gray-800 dark:text-slate-100">
                        数分
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() =>
                    !isBusy &&
                    !isRoadmapLoading &&
                    handleOpenRoadmap(foundationTrack)
                  }
                  disabled={isBusy || isRoadmapLoading}
                  className="mt-auto pt-5 w-full inline-flex items-center justify-between rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-4 py-3.5 text-sm font-bold shadow-lg shadow-gray-900/10 dark:shadow-white/10 transition-colors hover:bg-sky-600 dark:hover:bg-sky-300 disabled:opacity-70 disabled:pointer-events-none"
                >
                  <span>
                    {isRoadmapLoading
                      ? "ロードマップを準備中..."
                      : "ロードマップを作成する"}
                  </span>
                  {isRoadmapLoading ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <ArrowRight size={16} />
                  )}
                </button>
              </div>

              {foundationTrack.courseIds.map((courseId, index) => {
                const course = COURSES.find(item => item.id === courseId);
                if (!course) return null;

                const CourseIcon = getIconComponent(course.icon || "monitor");
                const totalCourseItems = courseTotalCounts[course.id] || 0;
                const courseMinutesValue = courseTotalMinutes[course.id] || 0;
                const completedCount = getCompletedCount(
                  foundationTrack.id,
                  course.id
                );
                const isThisCourseBusy = isBusy && busyCourseId === course.id;

                let status: CourseStepStatus = "NOT_STARTED";
                if (
                  totalCourseItems > 0 &&
                  completedCount >= totalCourseItems
                ) {
                  status = "COMPLETED";
                } else if (completedCount > 0) {
                  status = "IN_PROGRESS";
                }

                return (
                  <div
                    key={course.id}
                    className="group rounded-[28px] border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-5 lg:p-6 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        <span>Step {index + 2}</span>
                      </div>
                      <div
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${
                          status === "COMPLETED"
                            ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300"
                            : status === "IN_PROGRESS"
                              ? "bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <span>{getStatusLabel(status)}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-start justify-between gap-3">
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-md"
                        style={{
                          backgroundColor:
                            course.color || foundationTrack.color,
                        }}
                      >
                        {isThisCourseBusy ? (
                          <Loader2 size={20} className="animate-spin" />
                        ) : status === "COMPLETED" ? (
                          <CheckCircle size={22} />
                        ) : status === "IN_PROGRESS" ? (
                          <PlayCircle size={22} />
                        ) : (
                          <CourseIcon size={22} />
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                          {totalCourseItems > 0
                            ? `${completedCount}/${totalCourseItems}`
                            : "--"}
                        </div>
                        <div className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
                          Progress
                        </div>
                      </div>
                    </div>

                    <div className="mt-5">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-slate-50">
                        {course.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-slate-200 min-h-[44px]">
                        {course.desc}
                      </p>
                    </div>

                    <div className="mt-5 rounded-2xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-900 p-4">
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <div className="text-gray-500 dark:text-slate-300">
                            学習項目
                          </div>
                          <div className="mt-1 font-bold text-gray-800 dark:text-slate-100">
                            {totalCourseItems > 0
                              ? `${totalCourseItems}件`
                              : "取得中"}
                          </div>
                        </div>
                        <div>
                          <div className="text-gray-500 dark:text-slate-300">
                            目安時間
                          </div>
                          <div className="mt-1 font-bold text-gray-800 dark:text-slate-100">
                            {formatTime(courseMinutesValue)}
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-teal-500 via-sky-500 to-indigo-500 transition-all"
                          style={{
                            width:
                              totalCourseItems > 0
                                ? `${Math.min(
                                    100,
                                    Math.round(
                                      (completedCount / totalCourseItems) * 100
                                    )
                                  )}%`
                                : "0%",
                          }}
                        />
                      </div>
                    </div>

                    <button
                      onClick={() =>
                        !isBusy &&
                        onSelectCourse({
                          trackId: foundationTrack.id,
                          course,
                        })
                      }
                      disabled={isBusy}
                      className="mt-5 w-full inline-flex items-center justify-between rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-4 py-3.5 text-sm font-bold shadow-lg shadow-gray-900/10 dark:shadow-white/10 transition-colors hover:bg-sky-600 dark:hover:bg-sky-300 disabled:opacity-70 disabled:pointer-events-none"
                    >
                      <span>
                        {status === "NOT_STARTED"
                          ? "はじめる"
                          : "続きから進める"}
                      </span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 rounded-[24px] border border-dashed border-gray-300 dark:border-gray-700 bg-white/80 dark:bg-gray-900/70 px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-gray-800 dark:text-slate-100">
                  共通基礎のあと
                </h3>
                <p className="mt-1 text-sm text-gray-600 dark:text-slate-200 leading-relaxed">
                  コース数が増えても、最初に見るのはこの共通基礎だけです。完了後に、次に進む専門コースを選ぶ流れに分岐します。
                </p>
              </div>
              <div className="inline-flex items-center gap-2 text-sm font-bold text-teal-700 dark:text-teal-300">
                <span>専門ロードマップへ分岐</span>
                <ArrowRight size={16} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {roadmapCurriculum && (
        <RoadmapModal
          key={roadmapCurriculum.curriculumId}
          isOpen={isRoadmapModalOpen}
          onClose={handleCloseRoadmap}
          curriculum={roadmapCurriculum}
          trackId={roadmapCurriculum.curriculumId}
        />
      )}
    </div>
  );
}
