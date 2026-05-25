import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Calendar,
  ExternalLink,
  GripVertical,
  BookOpen,
  ClipboardList,
} from "lucide-react";
import type { KanbanItemData } from "@shared/types";
import {
  formatDateOnlyInTimezone,
  isDateOnlyBefore,
  normalizeDateOnlyValue,
} from "@shared/date";

interface KanbanCardProps {
  item: KanbanItemData;
  onClick: (item: KanbanItemData) => void;
}

type KanbanCardPresentationProps = {
  item: KanbanItemData;
  isDragging?: boolean;
  isOverlay?: boolean;
  onClick?: () => void;
  dragHandleProps?: React.ComponentPropsWithoutRef<"button">;
};

const KanbanCardPresentation: React.FC<KanbanCardPresentationProps> = ({
  item,
  isDragging = false,
  isOverlay,
  onClick,
  dragHandleProps,
}) => {
  const dueDate = normalizeDateOnlyValue(item.dueDate) ?? null;
  const completedAt = normalizeDateOnlyValue(item.completedAt) ?? null;

  const isOverdue =
    dueDate &&
    item.status !== "completed" &&
    isDateOnlyBefore(dueDate, formatDateOnlyInTimezone());

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={`${item.itemTitle}${isOverdue ? " (期限超過)" : ""}${item.status === "completed" ? " (完了)" : ""}`}
      className={`
        group h-full rounded-lg border bg-white shadow-sm transition-all
        dark:bg-gray-800
        ${onClick ? "cursor-pointer hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500" : ""}
        ${isDragging ? "opacity-30" : ""}
        ${isOverlay ? "pointer-events-none rotate-2 scale-105 shadow-xl" : ""}
        ${isOverdue ? "border-red-300 dark:border-red-700" : "border-gray-200 dark:border-gray-700"}
      `}
      onClick={onClick}
      onKeyDown={
        onClick
          ? e => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="p-3">
        <div className="flex items-start gap-2">
          {dragHandleProps ? (
            <button
              aria-label={`${item.itemTitle}を並び替え`}
              className="mt-0.5 flex-shrink-0 cursor-grab p-0.5 text-gray-300 hover:text-gray-500 active:cursor-grabbing dark:text-gray-600 dark:hover:text-gray-400"
              {...dragHandleProps}
            >
              <GripVertical size={14} />
            </button>
          ) : (
            <div
              aria-hidden="true"
              className="mt-0.5 flex-shrink-0 p-0.5 text-gray-300 dark:text-gray-600"
            >
              <GripVertical size={14} />
            </div>
          )}
          <div className="flex-1 min-w-0">
            {item.chapterTitle && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 mb-1.5">
                <BookOpen size={10} />
                <span className="truncate max-w-[160px]">
                  {item.chapterTitle}
                </span>
              </span>
            )}
            <p className="text-sm font-medium text-gray-800 dark:text-gray-200 leading-snug">
              {item.itemTitle}
            </p>

            <div className="flex items-center gap-2 mt-2 flex-wrap">
              {item.hasAssignment && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400">
                  <ClipboardList size={10} />
                  課題
                </span>
              )}
              {item.prRequired && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300">
                  PR必須
                </span>
              )}
              {dueDate && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] ${
                    isOverdue
                      ? "text-red-600 dark:text-red-400 font-bold"
                      : "text-gray-500 dark:text-gray-400"
                  }`}
                >
                  <Calendar size={11} />
                  {dueDate}
                </span>
              )}
              {item.prUrl && (
                <a
                  href={item.prUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[11px] text-indigo-500 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                  onClick={e => e.stopPropagation()}
                >
                  <ExternalLink size={11} />
                  PR
                </a>
              )}
              {item.status === "completed" && completedAt && (
                <span className="text-[11px] text-green-600 dark:text-green-400">
                  {completedAt}完了
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const KanbanCard: React.FC<KanbanCardProps> = ({ item, onClick }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, data: { item } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <KanbanCardPresentation
        item={item}
        isDragging={isDragging}
        onClick={() => onClick(item)}
        dragHandleProps={{
          type: "button",
          ...attributes,
          ...listeners,
          onClick: e => e.stopPropagation(),
        }}
      />
    </div>
  );
};

export const KanbanCardOverlay: React.FC<{ item: KanbanItemData }> = ({
  item,
}) => {
  return <KanbanCardPresentation item={item} isOverlay />;
};
