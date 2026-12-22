"use client";

import type { ReactNode, RefObject } from "react";

import { AlertTriangle, HelpCircle } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "#app/components/ui/alert-dialog";
import { Button } from "#app/components/ui/button";
import { cn } from "#app/lib/cn";

type ConfirmContentProps = {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** `default` for a step forward, such as publishing; the rest take something away. */
  tone?: "default" | "destructive";
  /** Takes focus afterwards when the control that asked is gone, as a menu item is. */
  returnFocusRef?: RefObject<HTMLElement | null>;
} & (
  | {
      form: string;
      onConfirm?: never;
    }
  | {
      form?: never;
      onConfirm: VoidFunction;
    }
);

export function ConfirmAction({
  children,
  ...content
}: ConfirmContentProps & { children: ReactNode }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <ConfirmContent {...content} />
    </AlertDialog>
  );
}

type ConfirmDialogProps = ConfirmContentProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** The same question for a caller that opens it itself, such as a menu item. */
export function ConfirmDialog({ open, onOpenChange, ...content }: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <ConfirmContent {...content} />
    </AlertDialog>
  );
}

function ConfirmContent({
  title,
  description,
  confirmLabel,
  tone = "destructive",
  returnFocusRef,
  ...props
}: ConfirmContentProps) {
  const Icon = tone === "destructive" ? AlertTriangle : HelpCircle;

  return (
    <AlertDialogContent
      onCloseAutoFocus={(event) => {
        if (!returnFocusRef?.current) return;
        event.preventDefault();
        returnFocusRef.current.focus();
      }}
    >
      <AlertDialogHeader>
        <div
          className={cn(
            "mb-1 inline-flex h-11 w-11 items-center justify-center rounded-2xl ring-1",
            tone === "destructive"
              ? "bg-destructive/10 text-destructive ring-destructive/10"
              : "bg-primary/10 text-primary ring-primary/10",
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>
        <AlertDialogCancel asChild>
          <Button variant="outline" className="min-w-28">
            Odustani
          </Button>
        </AlertDialogCancel>

        <AlertDialogAction asChild>
          {"form" in props ? (
            <Button type="submit" form={props.form} variant={tone} className="min-w-32 shadow-sm">
              {confirmLabel}
            </Button>
          ) : (
            <Button
              type="button"
              variant={tone}
              className="min-w-32 shadow-sm"
              onClick={props.onConfirm}
            >
              {confirmLabel}
            </Button>
          )}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
