import React, { useState } from "react";
import {
  CurriculumIndex,
  CurriculumItem,
  KanbanStatus,
} from "@/../../shared/types";
import {
  ChevronDown,
  ChevronRight,
  BookOpen,
  Circle,
  Clock,
  CheckCircle,
  Menu,
} from "lucide-react";

interface SidebarProps {
  curriculum: CurriculumIndex;
  currentItem: CurriculumItem | null;
  onSelectItem: (item: CurriculumItem) => void;
  onToggleSidebar: () => void;
  onClose: () => void;
  itemStatuses: Record<string, KanbanStatus>;
}

export default function Sidebar({
  curriculum,
  currentItem,
  onSelectItem,
  onToggleSidebar,
  onClose,
  itemStatuses,
}: SidebarProps) {
  const [openChapters, setOpenChapters] = useState<Record<string, boolean>>(
    () => {
      const initial: Record<string, boolean> = {};
      if (curriculum && curriculum.chapters) {
        curriculum.chapters.forEach(c => (initial[c.id] = true));
      }
      return initial;
    }
  );

  const toggleChapter = (chapterId: string) => {
    setOpenChapters(prev => ({ ...prev, [chapterId]: !prev[chapterId] }));
  };

  const chapters = curriculum?.chapters || [];

  const totalItems = chapters.reduce(
    (sum, c) => sum + (c.items?.length || 0),
    0
  );
  const completedCount = Object.values(itemStatuses).filter(
    s => s === "completed"
  ).length;
  const overallProgress =
    totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 0;

  return (
    <aside className="w-72 lg:w-80 bg-white dark:bg-gray-900 border-r border-gray-300 dark:border-gray-700 flex flex-col h-full shadow-xl lg:shadow-none font-sans transition-colors z-40">
      <div className="p-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 transition-colors">
        <div className="flex items-center gap-2 mb-3">
          <button
            onClick={onToggleSidebar}
            className="p-2 -ml-1 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            aria-label="サイドバーを閉じる"
            title="サイドバーを閉じる"
          >
            <Menu size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <h2
              className="font-bold text-gray-800 dark:text-gray-100 truncate text-base lg:text-lg"
              title={curriculum.title}
            >
              {curriculum.title}
            </h2>
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between text-[10px] font-bold text-gray-500 dark:text-gray-500 uppercase tracking-wider">
            <span>Overall Progress</span>
            <span>{overallProgress}%</span>
          </div>
          <div className="h-1.5 w-full bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all duration-500 ease-out"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1 bg-white dark:bg-gray-900">
        {chapters.map(chapter => {
          const items = chapter.items || [];
          const chapterItemIds = items.map(i => i.id);
          const completedInChapter = chapterItemIds.filter(
            id => itemStatuses[id] === "completed"
          ).length;

          return (
            <div key={chapter.id} className="mb-2">
              <button
                onClick={() => toggleChapter(chapter.id)}
                className="w-full flex items-center justify-between p-2.5 text-sm font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors text-left group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <BookOpen
                    size={16}
                    className="text-gray-400 dark:text-gray-500 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex-shrink-0"
                  />
                  <span className="truncate">{chapter.title}</span>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono">
                    {completedInChapter}/{chapterItemIds.length}
                  </span>
                  {openChapters[chapter.id] ? (
                    <ChevronDown
                      size={14}
                      className="text-gray-400 dark:text-gray-500"
                    />
                  ) : (
                    <ChevronRight
                      size={14}
                      className="text-gray-400 dark:text-gray-500"
                    />
                  )}
                </div>
              </button>

              {openChapters[chapter.id] && (
                <div className="mt-1 ml-4 border-l-2 border-gray-200 dark:border-gray-800 space-y-0.5">
                  {items.map(item => {
                    const isActive = currentItem?.id === item.id;
                    const status: KanbanStatus =
                      itemStatuses[item.id] || "not_started";

                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          onSelectItem(item);
                          if (window.innerWidth < 1024) onClose();
                        }}
                        className={`
                          w-full flex items-center gap-2 p-2.5 text-sm rounded-lg text-left transition-all relative ml-2
                          ${
                            isActive
                              ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-semibold shadow-sm border border-blue-100 dark:border-blue-900/50"
                              : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-gray-200 border border-transparent"
                          }
                        `}
                      >
                        {status === "completed" ? (
                          <CheckCircle
                            size={15}
                            className="text-green-500 dark:text-green-400 flex-shrink-0"
                          />
                        ) : status === "in_progress" ? (
                          <Clock
                            size={15}
                            className="text-indigo-500 dark:text-indigo-400 flex-shrink-0"
                          />
                        ) : (
                          <Circle
                            size={15}
                            className={`${isActive ? "text-blue-500 dark:text-blue-400" : "text-gray-300 dark:text-gray-600"} flex-shrink-0`}
                          />
                        )}
                        <span className="truncate flex-1">{item.title}</span>

                        {item.hasAssignment !== undefined &&
                          (item.hasAssignment ? (
                            <span className="flex-shrink-0 px-1.5 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300 rounded font-medium border border-blue-200 dark:border-blue-800/50 leading-none">
                              課題
                            </span>
                          ) : (
                            <span className="flex-shrink-0 px-1.5 py-0.5 text-xs bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 rounded border border-gray-200 dark:border-gray-600 leading-none">
                              読む
                            </span>
                          ))}

                        {isActive && item.hasAssignment === undefined && (
                          <div className="absolute right-2 w-1.5 h-1.5 bg-blue-500 dark:bg-blue-400 rounded-full animate-pulse"></div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
