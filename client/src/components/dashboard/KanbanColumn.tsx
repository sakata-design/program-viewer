import React from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { KanbanCard } from "./KanbanCard";
import type { KanbanItemData, KanbanStatus } from "@shared/types";

const STATUS_CONFIG: Record<
  KanbanStatus,
  { color: string; bg: string; border: string; dot: string }
> = {
  not_started: {
    color: "text-gray-600 dark:text-gray-300",
    bg: "bg-gray-50 dark:bg-gray-800/50",
    border: "border-gray-200 dark:border-gray-700",
    dot: "bg-gray-400",
  },
  in_progress: {
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-50/50 dark:bg-blue-900/10",
    border: "border-blue-200 dark:border-blue-800",
    dot: "bg-blue-500",
  },
  completed: {
    color: "text-green-600 dark:text-green-400",
    bg: "bg-green-50/50 dark:bg-green-900/10",
    border: "border-green-200 dark:border-green-800",
    dot: "bg-green-500",
  },
};

interface KanbanColumnProps {
  id: KanbanStatus;
  title: string;
  items: KanbanItemData[];
  onCardClick: (item: KanbanItemData) => void;
  maxHeightClass?: string;
}

export const KanbanColumn: React.FC<KanbanColumnProps> = ({
  id,
  title,
  items,
  onCardClick,
  maxHeightClass = "max-h-[calc(100vh-280px)]",
}) => {
  const { setNodeRef, isOver } = useDroppable({ id });
  const config = STATUS_CONFIG[id];

  return (
    <div
      className={`flex flex-col rounded-xl border ${config.border} ${config.bg} min-h-[300px] transition-all ${
        isOver ? "ring-2 ring-indigo-400 dark:ring-indigo-500 scale-[1.01]" : ""
      }`}
    >
      <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${config.dot}`} />
          <h3 className={`font-bold text-sm ${config.color}`}>{title}</h3>
        </div>
        <span className="text-xs font-bold text-gray-400 dark:text-gray-500 bg-white dark:bg-gray-800 px-2 py-0.5 rounded-full">
          {items.length}
        </span>
      </div>

      <div
        ref={setNodeRef}
        className={`flex-1 p-2 space-y-2 overflow-y-auto ${maxHeightClass}`}
      >
        <SortableContext
          items={items.map(i => i.id)}
          strategy={verticalListSortingStrategy}
        >
          {items.map(item => (
            <KanbanCard key={item.id} item={item} onClick={onCardClick} />
          ))}
        </SortableContext>
        {items.length === 0 && (
          <div className="flex items-center justify-center h-20 text-sm text-gray-400 dark:text-gray-500 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg">
            ドラッグしてここに移動
          </div>
        )}
      </div>
    </div>
  );
};
