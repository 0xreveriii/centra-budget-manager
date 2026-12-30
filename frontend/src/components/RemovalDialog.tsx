import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

interface RemovalDialogProps {
  open: boolean;
  title: string;
  description: ReactNode;
  children?: ReactNode;
  error: string;
  pending: boolean;
  disabled?: boolean;
  action?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm?: () => void;
}

export function RemovalDialog({
  open, title, description, children, error, pending, disabled,
  action, destructive = true, onCancel, onConfirm,
}: RemovalDialogProps) {
  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !pending) onCancel(); }}>
      <DialogContent
        className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-[408px] gap-4 overflow-y-auto rounded-[20px] border-0 p-5 sm:p-6"
        showCloseButton={!pending}
        onInteractOutside={event => event.preventDefault()}
      >
        <div className="space-y-2">
          <DialogTitle className="pr-8 text-xl font-semibold tracking-tight [overflow-wrap:anywhere]">{title}</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed [overflow-wrap:anywhere]">{description}</DialogDescription>
        </div>
        {children}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 pt-1 [&>button]:min-h-9 [&>button]:rounded-xl [&>button]:px-4 [&>button]:text-[13px] [&>button]:font-semibold [&>button]:disabled:opacity-50 pointer-coarse:[&>button]:min-h-11">
          <button type="button" disabled={pending} onClick={onCancel} className="bg-on-surface/5 hover:bg-on-surface/10">
            {action ? "Cancel" : "Close"}
          </button>
          {action && onConfirm && (
            <button
              type="button"
              className={destructive ? "bg-[#be3038] text-white enabled:hover:bg-[#a8242b]" : "bg-on-surface text-surface-container-lowest"}
              onClick={onConfirm}
              disabled={disabled || pending}
            >
              {pending ? (destructive ? "Deleting…" : "Archiving…") : action}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
