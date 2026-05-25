import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import DashboardContent from "./DashboardContent";
import { useDashboardModal } from "@/contexts/DashboardModalContext";
import { COURSES, FOUNDATION_TRACK_ID, TRACKS } from "@shared/const";
import type { Track } from "@shared/types";

type DashboardStats = {
  pct: number;
  completed: number;
  inProgress: number;
  total: number;
  hasRoadmap: boolean;
};

const INITIAL_STATS: DashboardStats = {
  pct: 0,
  completed: 0,
  inProgress: 0,
  total: 0,
  hasRoadmap: false,
};

export default function DashboardModal() {
  const { isOpen, setOpen } = useDashboardModal();
  const activeTracks = useMemo<Track[]>(
    () =>
      TRACKS.filter(track =>
        track.courseIds.some(courseId => {
          const course = COURSES.find(c => c.id === courseId);
          return Boolean(course && !course.disabled);
        })
      ),
    []
  );
  const defaultTrackId =
    activeTracks.find(track => track.id === FOUNDATION_TRACK_ID)?.id ??
    activeTracks[0]?.id ??
    "";
  const [selectedTrackId, setSelectedTrackId] = useState(defaultTrackId);
  const [stats, setStats] = useState<DashboardStats>(INITIAL_STATS);
  const selectedTrack = useMemo(
    () => activeTracks.find(track => track.id === selectedTrackId) || null,
    [activeTracks, selectedTrackId]
  );

  useEffect(() => {
    if (activeTracks.length === 0) {
      if (selectedTrackId !== "") {
        setSelectedTrackId("");
      }
      return;
    }
    if (!activeTracks.some(track => track.id === selectedTrackId)) {
      setSelectedTrackId(activeTracks[0]?.id ?? "");
    }
  }, [activeTracks, selectedTrackId]);

  useEffect(() => {
    setStats(INITIAL_STATS);
  }, [selectedTrackId]);

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      <DialogContent
        className="sm:max-w-6xl w-[calc(100%-1rem)] max-h-[90vh] overflow-y-auto bg-gray-50 dark:bg-gray-900"
        showCloseButton={true}
      >
        <DialogTitle className="sr-only">進捗ダッシュボード</DialogTitle>
        <DialogHeader className="pr-12">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-3">
              <div>
                <div className="text-lg font-bold text-gray-900 dark:text-gray-100">
                  {selectedTrack?.title || "進捗ダッシュボード"}
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400">
                  共通基礎コースの進捗をまとめて確認します。
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                    {stats.hasRoadmap ? `${stats.pct}%` : "--"}
                  </div>
                  <div className="text-[10px] font-bold text-gray-400 uppercase">
                    完了率
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                    {stats.hasRoadmap ? stats.completed : "--"}
                  </div>
                  <div className="text-[10px] font-bold text-gray-400 uppercase">
                    完了
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                    {stats.hasRoadmap ? stats.inProgress : "--"}
                  </div>
                  <div className="text-[10px] font-bold text-gray-400 uppercase">
                    進行中
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-600 dark:text-gray-400">
                    {stats.hasRoadmap ? stats.total : "--"}
                  </div>
                  <div className="text-[10px] font-bold text-gray-400 uppercase">
                    全体
                  </div>
                </div>
              </div>
            </div>
          </div>
        </DialogHeader>
        <DashboardContent
          selectedTrackId={selectedTrackId}
          activeTracks={activeTracks}
          onStatsChange={setStats}
        />
      </DialogContent>
    </Dialog>
  );
}
