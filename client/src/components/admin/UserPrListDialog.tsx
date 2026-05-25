import { trpc } from "@/lib/trpc";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExternalLink, Loader2 } from "lucide-react";

const STATUS_LABELS = {
  not_started: "未着手",
  in_progress: "進行中",
  completed: "完了",
} as const;

const STATUS_BADGE_CLASS = {
  not_started:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  in_progress:
    "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  completed:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
} as const;

interface UserPrListDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: number | null;
  trackId: string;
  userName: string;
  trackTitle: string;
}

export default function UserPrListDialog({
  open,
  onOpenChange,
  userId,
  trackId,
  userName,
  trackTitle,
}: UserPrListDialogProps) {
  const itemsQuery = trpc.dashboard.adminGetUserItemsByTrack.useQuery(
    { userId: userId!, trackId },
    { enabled: open && userId !== null }
  );

  const prItems = (itemsQuery.data ?? []).filter(item => item.prUrl);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[80vh] flex flex-col bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">
            {userName} のPR提出一覧
          </DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-400">
            {trackTitle}
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto flex-1 -mx-6 px-6">
          {itemsQuery.isLoading ? (
            <div className="h-40 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
            </div>
          ) : itemsQuery.isError ? (
            <div className="h-40 flex items-center justify-center text-sm text-rose-500">
              データの取得に失敗しました。
            </div>
          ) : prItems.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-sm text-gray-500 dark:text-gray-400">
              PR提出済みのアイテムはありません。
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-900/40 sticky top-0">
                <tr className="text-left text-gray-500 dark:text-gray-400">
                  <th className="px-3 py-2 font-semibold">アイテム</th>
                  <th className="px-3 py-2 font-semibold">ステータス</th>
                  <th className="px-3 py-2 font-semibold">完了日</th>
                  <th className="px-3 py-2 font-semibold">PR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {prItems.map(item => (
                  <tr
                    key={item.id}
                    className="hover:bg-gray-50/70 dark:hover:bg-gray-700/30"
                  >
                    <td className="px-3 py-2 text-gray-900 dark:text-gray-100">
                      {item.itemTitle ?? item.itemId}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_BADGE_CLASS[item.status]}`}
                      >
                        {STATUS_LABELS[item.status]}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-gray-700 dark:text-gray-300">
                      {item.completedAt ?? "-"}
                    </td>
                    <td className="px-3 py-2">
                      <a
                        href={item.prUrl!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        <ExternalLink size={14} />
                        <span className="truncate max-w-[200px]">
                          {extractPrLabel(item.prUrl!)}
                        </span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function extractPrLabel(url: string): string {
  try {
    const match = url.match(/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)/);
    if (match) {
      return `${match[1]}#${match[2]}`;
    }
  } catch {
    // fall through
  }
  return url;
}
