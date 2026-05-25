import React, { useState, useEffect } from "react";
import { X, Calendar, Link2, CheckCircle2, BookOpen } from "lucide-react";
import type { KanbanItemData } from "@shared/types";
import { normalizeDateOnlyValue } from "@shared/date";
import { isValidHttpUrl } from "@shared/url";

interface KanbanCardEditDialogProps {
  item: KanbanItemData | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    id: number,
    data: {
      dueDate?: string | null;
      completedAt?: string | null;
      prUrl?: string | null;
    }
  ) => void;
  readOnly?: boolean;
}

export const KanbanCardEditDialog: React.FC<KanbanCardEditDialogProps> = ({
  item,
  isOpen,
  onClose,
  onSave,
  readOnly = false,
}) => {
  const [dueDate, setDueDate] = useState("");
  const [completedAt, setCompletedAt] = useState("");
  const [prUrl, setPrUrl] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setDueDate(normalizeDateOnlyValue(item.dueDate) ?? "");
      setCompletedAt(normalizeDateOnlyValue(item.completedAt) ?? "");
      setPrUrl(item.prUrl || "");
      setFormError(null);
    }
  }, [item]);

  if (!isOpen || !item) return null;

  const handleSave = () => {
    const trimmedPrUrl = prUrl.trim();
    if (trimmedPrUrl && !isValidHttpUrl(trimmedPrUrl)) {
      setFormError("PR URL は http/https の有効なURLを入力してください。");
      return;
    }

    if (item.status === "completed") {
      if (!completedAt) {
        setFormError("完了ステータスでは完了日の入力が必須です。");
        return;
      }
      if (item.prRequired && !trimmedPrUrl) {
        setFormError("この項目は PR URL が必須です。");
        return;
      }
    }

    onSave(item.id, {
      dueDate: dueDate || null,
      completedAt: completedAt || null,
      prUrl: trimmedPrUrl || null,
    });
    onClose();
  };

  const statusLabel =
    item.status === "not_started"
      ? "未着手"
      : item.status === "in_progress"
        ? "進行中"
        : "完了";

  const statusColor =
    item.status === "not_started"
      ? "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
      : item.status === "in_progress"
        ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
        : "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-gray-900 w-full max-w-lg rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex items-start justify-between">
          <div className="flex-1 min-w-0">
            {item.chapterTitle && (
              <div className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 font-bold mb-1">
                <BookOpen size={12} />
                {item.chapterTitle}
              </div>
            )}
            <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">
              {item.itemTitle}
            </h3>
            <span
              className={`inline-block mt-2 px-2.5 py-0.5 rounded-full text-xs font-bold ${statusColor}`}
            >
              {statusLabel}
            </span>
            {item.prRequired && (
              <span className="inline-block mt-2 ml-2 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                PR必須
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors ml-2"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">
          {/* 目標期日 */}
          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-300 mb-1.5">
              <Calendar size={14} className="text-indigo-500" />
              目標期日
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
              disabled={readOnly}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>

          {/* 完了日 */}
          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-300 mb-1.5">
              <CheckCircle2 size={14} className="text-green-500" />
              完了日
            </label>
            <input
              type="date"
              value={completedAt}
              onChange={e => setCompletedAt(e.target.value)}
              disabled={readOnly}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>

          {/* PR URL */}
          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-300 mb-1.5">
              <Link2 size={14} className="text-purple-500" />
              PR URL
            </label>
            <input
              type="url"
              value={prUrl}
              onChange={e => setPrUrl(e.target.value)}
              disabled={readOnly}
              placeholder="https://github.com/..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none placeholder:text-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            {prUrl && (
              <a
                href={prUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <Link2 size={11} /> PRを開く
              </a>
            )}
          </div>

          {formError && (
            <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {formError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-700 flex justify-end gap-3 bg-gray-50/50 dark:bg-gray-800/30">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            {readOnly ? "閉じる" : "キャンセル"}
          </button>
          {!readOnly && (
            <button
              onClick={handleSave}
              className="px-5 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm transition-colors"
            >
              保存
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
