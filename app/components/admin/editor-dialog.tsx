import { useRef, useState, type ReactNode } from "react";

import { toast } from "sonner";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "#app/components/ui/sheet";
import { cn } from "#app/lib/cn";

type EditorDialogProps = {
  /** Keep short confirmations centered even on a phone. */
  compact?: boolean;
  open: boolean;
  onClose: VoidFunction;
  title: string;
  description?: string;
  children: ReactNode;
};

export function EditorDialog({ open, onClose, ...content }: EditorDialogProps) {
  // Callers drop the record at once. Keep it visible until the exit animation ends.
  const [lastOpen, setLastOpen] = useState(content);
  const openerRef = useRef<HTMLElement | null>(null);
  const { title, description, children, compact } = open ? content : lastOpen;

  if (open && lastOpen.children !== children) setLastOpen(content);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        side="center"
        className={cn(
          "grid grid-rows-[auto_minmax(0,1fr)] gap-0 p-0",
          !compact &&
            "max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:[border-width:env(safe-area-inset-top)_env(safe-area-inset-right)_env(safe-area-inset-bottom)_env(safe-area-inset-left)] max-sm:border-transparent",
        )}
        onOpenAutoFocus={() => {
          // Clear the previous save message. Actions inside the dialog can still show their own.
          toast.dismiss();
          openerRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          openerRef.current?.focus();
          openerRef.current = null;
        }}
        // Radix warns about a missing description unless this is left out on purpose.
        {...(description ? null : { "aria-describedby": undefined })}
      >
        <SheetHeader className="border-border border-b pr-14 pl-5">
          <SheetTitle className="font-display text-lg">{title}</SheetTitle>
          {description ? (
            <SheetDescription className="wrap-anywhere">{description}</SheetDescription>
          ) : null}
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  );
}
