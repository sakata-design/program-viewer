import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as React from "react";

import { Spinner } from "@/components/ui/spinner";

interface LoadingOverlayProps {
  open: boolean;
  title: string;
  description?: string;
}

function LoadingOverlay({ open, title, description }: LoadingOverlayProps) {
  React.useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={() => {}}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm" />
        <DialogPrimitive.Content
          className="fixed left-1/2 top-1/2 z-[10000] w-[min(420px,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-gray-200 bg-white p-6 shadow-2xl outline-none dark:border-gray-700 dark:bg-gray-900"
          onEscapeKeyDown={e => e.preventDefault()}
          onPointerDownOutside={e => e.preventDefault()}
          onInteractOutside={e => e.preventDefault()}
        >
          <div className="flex items-start gap-3">
            <Spinner className="mt-0.5 size-5 text-blue-600 dark:text-blue-400" />
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-sm font-bold text-gray-900 dark:text-gray-100">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export { LoadingOverlay };
