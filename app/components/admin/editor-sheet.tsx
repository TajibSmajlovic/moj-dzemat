import { useRef, useState, type ReactNode } from "react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "#app/components/ui/sheet";

type EditorSheetProps = {
  open: boolean;
  onClose: VoidFunction;
  title: string;
  description?: string;
  children: ReactNode;
};

/** The side panel for editing one record beside its list. */
export function EditorSheet({ open, onClose, ...content }: EditorSheetProps) {
  // Callers drop the record at once, but the panel shows it until it has slid out.
  const [lastOpen, setLastOpen] = useState(content);
  const openerRef = useRef<Element | null>(null);
  const { title, description, children } = open ? content : lastOpen;

  if (open && lastOpen.children !== children) setLastOpen(content);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 sm:max-w-lg"
        // Radix returns focus only to its own trigger, and the panel opens from any row.
        onFocus={({ relatedTarget }) => {
          openerRef.current ??= relatedTarget;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (openerRef.current instanceof HTMLElement) openerRef.current.focus();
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
