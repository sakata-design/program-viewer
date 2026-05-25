import { useState, useRef, useEffect } from "react";
import { User, LogOut, Edit2, Check, X, Sun, Moon } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";

interface AccountPopupProps {
  user: {
    id: number;
    name: string | null;
    email: string | null;
  };
  onLogout: () => void;
  disabled?: boolean;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export default function AccountPopup({
  user,
  onLogout,
  disabled = false,
  isDarkMode,
  onToggleDarkMode,
}: AccountPopupProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(user.name || "");
  const popupRef = useRef<HTMLDivElement>(null);
  const utils = trpc.useUtils();
  const updateNameMutation = trpc.auth.updateName.useMutation({
    onSuccess: async () => {
      // auth.meクエリのキャッシュを無効化して再取得
      await utils.auth.me.invalidate();
      setIsEditing(false);
    },
    onError: error => {
      console.error("Failed to update name:", error);
      setEditedName(user.name || "");
    },
  });

  // ポップアップ外クリックで閉じる
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popupRef.current &&
        !popupRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (disabled) {
      setIsOpen(false);
      setIsEditing(false);
    }
  }, [disabled]);

  const handleSaveName = async () => {
    if (!editedName.trim()) {
      setEditedName(user.name || "");
      setIsEditing(false);
      return;
    }

    try {
      await updateNameMutation.mutateAsync({ name: editedName.trim() });
    } catch (error) {
      console.error("Failed to update name:", error);
      setEditedName(user.name || "");
    }
  };

  const handleCancel = () => {
    setEditedName(user.name || "");
    setIsEditing(false);
  };

  const handleLogout = () => {
    setIsOpen(false);
    onLogout();
  };

  return (
    <div className="relative" ref={popupRef}>
      {/* アカウントボタン */}
      <button
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className="p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:pointer-events-none"
        title="アカウント"
        aria-label="アカウント"
      >
        <User size={20} />
      </button>

      {/* ポップアップ */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-50">
          {/* ユーザー情報セクション */}
          <div className="p-4 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center">
                <User
                  size={20}
                  className="text-indigo-600 dark:text-indigo-400"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                  {user.name || "ユーザー"}
                </p>
                {user.email && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {user.email}
                  </p>
                )}
              </div>
            </div>

            {/* ユーザー名編集 */}
            {isEditing ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={editedName}
                  onChange={e => setEditedName(e.target.value)}
                  placeholder="ユーザー名を入力"
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="default"
                    onClick={handleSaveName}
                    disabled={updateNameMutation.isPending}
                    className="flex-1 gap-1"
                  >
                    <Check size={16} />
                    保存
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCancel}
                    className="flex-1 gap-1"
                  >
                    <X size={16} />
                    キャンセル
                  </Button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setIsEditing(true)}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <Edit2 size={16} />
                ユーザー名を変更
              </button>
            )}
          </div>

          {/* テーマ切り替え */}
          {onToggleDarkMode && (
            <div className="p-2 border-b border-gray-200 dark:border-gray-700">
              <button
                onClick={onToggleDarkMode}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
                {isDarkMode
                  ? "ライトモードへ切り替え"
                  : "ダークモードへ切り替え"}
              </button>
            </div>
          )}

          {/* ログアウトボタン */}
          <div className="p-2">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
            >
              <LogOut size={16} />
              ログアウト
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
