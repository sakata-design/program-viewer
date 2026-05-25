import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { COURSES, TRACKS } from "@shared/const";
import { ArrowLeft, Shield, Sun, Moon, Loader2, Search } from "lucide-react";
import { useLocation } from "wouter";
import AccountPopup from "@/components/AccountPopup";
import UserPrListDialog from "@/components/admin/UserPrListDialog";

const THEME_KEY = "curriculum_app_theme";

type HealthFilter = "all" | "has_data" | "risk" | "watch" | "good" | "no_data";
type SortBy = "health" | "completionRate" | "onTimeRate" | "name";
type SortOrder = "asc" | "desc";

const HEALTH_LABELS = {
  good: "良好",
  watch: "注意",
  risk: "要対応",
  no_data: "データなし",
} as const;

const HEALTH_BADGE_CLASS = {
  good: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  watch: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  risk: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
  no_data:
    "bg-slate-100 text-slate-700 dark:bg-slate-900/40 dark:text-slate-300",
} as const;

function formatRate(value: number | null): string {
  if (value === null) return "-";
  return `${value}%`;
}

export default function AdminDashboardPage() {
  const { user, logout, loading } = useAuth({
    redirectOnUnauthenticated: true,
  });
  const [, setLocation] = useLocation();

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) return saved === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const activeTracks = useMemo(
    () =>
      TRACKS.filter(t =>
        t.courseIds.some(id => {
          const c = COURSES.find(course => course.id === id);
          return c && !c.disabled;
        })
      ),
    []
  );
  const [selectedTrackId, setSelectedTrackId] = useState(
    activeTracks[0]?.id || ""
  );
  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedUser, setSelectedUser] = useState<{
    userId: number;
    name: string;
  } | null>(null);
  const [healthFilter, setHealthFilter] = useState<HealthFilter>("all");
  const [sortBy, setSortBy] = useState<SortBy>("health");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  useEffect(() => {
    localStorage.setItem(THEME_KEY, isDarkMode ? "dark" : "light");
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (!loading && user && user.role !== "admin") {
      setLocation("/");
    }
  }, [user, loading, setLocation]);

  const summariesQuery = trpc.dashboard.adminGetTrackUserSummaries.useQuery(
    {
      trackId: selectedTrackId,
      includeAdmins: false,
      sortBy,
      sortOrder,
    },
    {
      enabled: !!selectedTrackId && !!user && user.role === "admin",
    }
  );

  const summaries = summariesQuery.data || [];
  const selectedTrackTitle = useMemo(() => {
    return (
      activeTracks.find(track => track.id === selectedTrackId)?.title || ""
    );
  }, [activeTracks, selectedTrackId]);

  const filteredSummaries = useMemo(() => {
    const keyword = searchKeyword.trim().toLowerCase();
    return summaries.filter(summary => {
      if (healthFilter === "has_data") {
        if (summary.health === "no_data") return false;
      } else if (healthFilter !== "all" && summary.health !== healthFilter) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      const label = (
        summary.name ||
        summary.email ||
        `User #${summary.userId}`
      ).toLowerCase();
      return label.includes(keyword);
    });
  }, [summaries, searchKeyword, healthFilter]);

  const stats = useMemo(() => {
    const totalUsers = filteredSummaries.length;
    const finishedUsers = filteredSummaries.filter(
      summary => summary.isFinished
    ).length;
    const riskUsers = filteredSummaries.filter(
      summary => summary.health === "risk"
    ).length;
    const avgCompletionRate =
      totalUsers > 0
        ? Math.round(
            filteredSummaries.reduce(
              (sum, summary) => sum + summary.completionRate,
              0
            ) / totalUsers
          )
        : 0;
    const onTimeRates = filteredSummaries
      .map(summary => summary.onTimeRate)
      .filter((value): value is number => value !== null);
    const avgOnTimeRate =
      onTimeRates.length > 0
        ? Math.round(
            onTimeRates.reduce((sum, value) => sum + value, 0) /
              onTimeRates.length
          )
        : null;

    return {
      totalUsers,
      finishedUsers,
      riskUsers,
      avgCompletionRate,
      avgOnTimeRate,
    };
  }, [filteredSummaries]);

  const handleLogout = useCallback(async () => {
    await logout();
  }, [logout]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-gray-600 dark:text-gray-400">読み込み中...</p>
        </div>
      </div>
    );
  }

  if (user.role !== "admin") return null;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setLocation("/")}
              className="p-2 -ml-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="flex items-center gap-2">
              <Shield size={20} className="text-red-500" />
              <h1 className="font-bold text-gray-900 dark:text-white text-base">
                管理者ダッシュボード
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <AccountPopup user={user} onLogout={handleLogout} />
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1 block">
                ロードマップ
              </label>
              <select
                value={selectedTrackId}
                onChange={e => setSelectedTrackId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                {activeTracks.map(track => (
                  <option key={track.id} value={track.id}>
                    {track.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1 block">
                ユーザー検索
              </label>
              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={e => setSearchKeyword(e.target.value)}
                  placeholder="名前またはメールで検索"
                  className="w-full pl-9 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1 block">
                状態フィルタ
              </label>
              <select
                value={healthFilter}
                onChange={e => setHealthFilter(e.target.value as HealthFilter)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option value="all">すべて</option>
                <option value="has_data">データあり</option>
                <option value="risk">要対応</option>
                <option value="watch">注意</option>
                <option value="good">良好</option>
                <option value="no_data">データなし</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1 block">
                並び順
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={sortBy}
                  onChange={e => {
                    const nextSortBy = e.target.value as SortBy;
                    setSortBy(nextSortBy);
                    if (nextSortBy === "health" || nextSortBy === "name") {
                      setSortOrder("asc");
                    } else {
                      setSortOrder("desc");
                    }
                  }}
                  className="w-full px-2 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="health">要対応順</option>
                  <option value="completionRate">完了率</option>
                  <option value="onTimeRate">期限遵守率</option>
                  <option value="name">名前</option>
                </select>
                <select
                  value={sortOrder}
                  onChange={e => setSortOrder(e.target.value as SortOrder)}
                  className="w-full px-2 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="asc">昇順</option>
                  <option value="desc">降順</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
            <div className="text-xs text-gray-500 dark:text-gray-400">
              完了者
            </div>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {stats.finishedUsers}
              <span className="text-sm text-gray-400 ml-1">
                / {stats.totalUsers}
              </span>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
            <div className="text-xs text-gray-500 dark:text-gray-400">
              要対応者
            </div>
            <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
              {stats.riskUsers}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
            <div className="text-xs text-gray-500 dark:text-gray-400">
              平均完了率
            </div>
            <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
              {stats.avgCompletionRate}%
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
            <div className="text-xs text-gray-500 dark:text-gray-400">
              平均期限遵守率
            </div>
            <div className="text-2xl font-bold text-sky-600 dark:text-sky-400 mt-1">
              {formatRate(stats.avgOnTimeRate)}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
            <h2 className="font-bold text-gray-900 dark:text-gray-100">
              {selectedTrackTitle || "ロードマップ未選択"} の進捗一覧
            </h2>
          </div>

          {summariesQuery.isLoading ? (
            <div className="h-64 flex items-center justify-center">
              <div className="text-center space-y-3">
                <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto" />
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  読み込み中...
                </p>
              </div>
            </div>
          ) : summariesQuery.isError ? (
            <div className="h-64 flex items-center justify-center text-sm text-rose-500 px-4 text-center">
              進捗サマリーの取得に失敗しました。時間をおいて再試行してください。
            </div>
          ) : filteredSummaries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-gray-500 dark:text-gray-400 px-4 text-center">
              条件に一致するユーザーがいません。
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-[900px] w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-900/40">
                  <tr className="text-left text-gray-500 dark:text-gray-400">
                    <th className="px-4 py-3 font-semibold">ユーザー</th>
                    <th className="px-4 py-3 font-semibold">完了率</th>
                    <th className="px-4 py-3 font-semibold">期限遵守率</th>
                    <th className="px-4 py-3 font-semibold">期限超過未完了</th>
                    <th className="px-4 py-3 font-semibold">ステータス</th>
                    <th className="px-4 py-3 font-semibold">完了</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {filteredSummaries.map(summary => {
                    const userLabel =
                      summary.name ||
                      summary.email ||
                      `User #${summary.userId}`;
                    return (
                      <tr
                        key={summary.userId}
                        className="hover:bg-gray-50/70 dark:hover:bg-gray-700/30 cursor-pointer"
                        onClick={() =>
                          setSelectedUser({
                            userId: summary.userId,
                            name:
                              summary.name ||
                              summary.email ||
                              `User #${summary.userId}`,
                          })
                        }
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-gray-900 dark:text-gray-100">
                            {userLabel}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {summary.completedItems}/{summary.totalItems} 完了
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-gray-900 dark:text-gray-100">
                            {summary.completionRate}%
                          </div>
                          <div className="mt-1 h-1.5 w-28 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-indigo-500 rounded-full"
                              style={{ width: `${summary.completionRate}%` }}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-gray-900 dark:text-gray-100">
                          {formatRate(summary.onTimeRate)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-bold ${
                              summary.overdueOpenItems > 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-gray-700 dark:text-gray-300"
                            }`}
                          >
                            {summary.overdueOpenItems}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${HEALTH_BADGE_CLASS[summary.health]}`}
                          >
                            {HEALTH_LABELS[summary.health]}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          {summary.isFinished ? (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              完了済み
                            </span>
                          ) : (
                            <span className="text-gray-500 dark:text-gray-400">
                              未完了
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <UserPrListDialog
        open={selectedUser !== null}
        onOpenChange={open => {
          if (!open) setSelectedUser(null);
        }}
        userId={selectedUser?.userId ?? null}
        trackId={selectedTrackId}
        userName={selectedUser?.name ?? ""}
        trackTitle={selectedTrackTitle}
      />
    </div>
  );
}
