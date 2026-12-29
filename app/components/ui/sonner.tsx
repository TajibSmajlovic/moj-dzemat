import { useEffect, useRef } from "react";

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Toaster as Sonner, toast, type ToasterProps } from "sonner";

import { cn } from "#app/lib/cn";
import {
  parseActionToast,
  resolveToastTone,
  ToastSchema,
  type Toast as ToastPayload,
  type ToastInput,
  type ToastTone,
} from "#app/lib/toast";

const BASE_TOAST_CLASSNAME =
  "relative overflow-hidden rounded-2xl border bg-popover/95 text-popover-foreground shadow-[0_18px_40px_rgba(0,0,0,0.08)] backdrop-blur-sm before:absolute before:inset-y-0 before:left-0 before:w-1 before:content-['']";

const TOAST_TONE_STYLES: Record<ToastTone, string> = {
  neutral: "border-border/70 before:bg-border/80",
  primary:
    "border-primary/15 before:bg-primary shadow-[0_18px_40px_rgba(0,0,0,0.08),inset_0_1px_0_hsl(var(--primary)/0.07)]",
  secondary:
    "border-secondary/20 before:bg-secondary shadow-[0_18px_40px_rgba(0,0,0,0.08),inset_0_1px_0_hsl(var(--secondary)/0.09)]",
  destructive:
    "border-destructive/15 before:bg-destructive shadow-[0_18px_40px_rgba(0,0,0,0.08),inset_0_1px_0_hsl(var(--destructive)/0.08)]",
};

const TOAST_ICON_CLASSES: Record<ToastTone, string> = {
  neutral: "text-muted-foreground",
  primary: "text-primary",
  secondary: "text-secondary",
  destructive: "text-destructive",
};

// Messages use the bottom left corner. `--message-gap` and `--message-bars` in `tailwind.css`
// keep them clear of the buttons and bars there.
const TOAST_OFFSET = {
  bottom: "calc(var(--message-gap) + var(--message-bars))",
  left: "calc(var(--message-gap) + env(safe-area-inset-left))",
};
const MOBILE_TOAST_OFFSET = {
  right: "calc(16px + env(safe-area-inset-right))",
  bottom: "calc(16px + var(--message-bars))",
  left: "calc(16px + env(safe-area-inset-left))",
};

/**
 * Thin wrapper around sonner's Toaster. The app owns theme state instead of
 * using next-themes, so rich colors stay disabled and toast surfaces use the
 * same semantic CSS tokens that respond to the `.dark` class on <html>.
 */
function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="system"
      position="bottom-left"
      // Messages differ in width, so an older one would stick out behind the newest.
      visibleToasts={1}
      toastOptions={{ className: "min-[601px]:w-fit! min-[601px]:max-w-(--width)" }}
      className="toaster group print:hidden"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--width": "var(--message-width)",
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      offset={TOAST_OFFSET}
      mobileOffset={MOBILE_TOAST_OFFSET}
      {...props}
    />
  );
}

function showToast(toastInput?: ToastInput | null) {
  if (!toastInput) return;

  const parsed = ToastSchema.parse(toastInput);
  const tone = resolveToastTone(parsed);
  const method =
    parsed.type === "success"
      ? toast.success
      : parsed.type === "error"
        ? toast.error
        : toast.message;

  return method(parsed.title ?? parsed.description, {
    id: parsed.id,
    description: parsed.title ? parsed.description : undefined,
    className: cn(BASE_TOAST_CLASSNAME, TOAST_TONE_STYLES[tone]),
    classNames: {
      title: "text-sm font-semibold text-foreground",
      description: "text-muted-foreground text-sm leading-relaxed",
      icon: TOAST_ICON_CLASSES[tone],
    },
  });
}

function useToast(toastInput?: ToastPayload | null) {
  const lastToastIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!toastInput || toastInput.id === lastToastIdRef.current) return;

    showToast(toastInput);
    lastToastIdRef.current = toastInput.id;
  }, [toastInput]);
}

function useActionToast(actionData: unknown) {
  const lastSeenRef = useRef<unknown>(undefined);

  useEffect(() => {
    if (!actionData || actionData === lastSeenRef.current) return;

    const result = parseActionToast(actionData);

    if (result) showToast(result.toast);

    lastSeenRef.current = actionData;
  }, [actionData]);
}

/**
 * Shows the toast of a route's server action as soon as the result arrives. Use it
 * in `clientAction` when a list row or photo submits through a fetcher: the refreshed
 * page can drop that element before it renders its own result. A form sent before
 * hydration skips `clientAction`, so its page still needs `useActionToast`.
 */
async function withActionToast<Result>(serverAction: Promise<Result>): Promise<Result> {
  const result = await serverAction;

  const action = parseActionToast(result);

  if (action) showToast(action.toast);

  return result;
}

export { Toaster, useActionToast, useToast, withActionToast };
