import { useEffect, useState } from "react";
import { useLocation } from "react-router";

import { Bell } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { notificationSettingsHref } from "#app/features/web-push/preferences";
import { useWebPush } from "#app/features/web-push/web-push";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

const SESSION_KEY = "mdz:web-push-prompt-shown:v1";
const DISMISSAL_KEY = "mdz:web-push-prompt-dismissed:v1";
const DISMISSAL_MS = 30 * 24 * 60 * 60 * 1000;
const ENGAGEMENT_MS = 15_000;

export function WebPushPrompt() {
  const { pathname } = useLocation();
  const { state } = useWebPush();
  const [visible, setVisible] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const eligibleRoute = pathname === "/" || /^\/objave\/[^/]+$/.test(pathname);
  const eligibleState = state === "ready" || state === "install-required";

  const eligible = eligibleRoute && eligibleState;

  useEffect(() => {
    if (!eligible || !canShowPrompt()) return;

    return watchInteraction(() => setInteracted(true));
  }, [eligible]);

  useEffect(() => {
    if (!eligible || !interacted || visible) return;

    const show = () => {
      if (!canShowPrompt()) return;
      sessionStorage.setItem(SESSION_KEY, "1");
      setVisible(true);
    };

    return watchEngagement(show);
  }, [eligible, interacted, visible]);

  if (!visible || !eligible) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISSAL_KEY, String(Date.now() + DISMISSAL_MS));
    setVisible(false);
  };

  return <WebPushPromptView onDismiss={dismiss} />;
}

export function WebPushPromptView({ onDismiss }: { onDismiss: () => void }) {
  return (
    <aside
      aria-labelledby="web-push-prompt-title"
      className="border-border bg-card fixed right-[calc(0.75rem+env(safe-area-inset-right))] bottom-[calc(var(--public-bar,env(safe-area-inset-bottom))+0.75rem)] left-[calc(0.75rem+env(safe-area-inset-left))] z-40 rounded-2xl border p-4 shadow-lg sm:right-auto sm:left-[calc(1rem+env(safe-area-inset-left))] sm:w-[23rem]"
    >
      <h2
        id="web-push-prompt-title"
        className="font-display text-foreground flex items-center gap-2 text-base font-semibold"
      >
        <Bell className="text-primary size-4 shrink-0" aria-hidden="true" />
        Želite li obavijesti iz džemata?
      </h2>
      <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
        Sami birate: smrtovnice, novosti ili samo hitne poruke.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild className="min-h-11 rounded-full px-5">
          <PublicTransitionLink
            to={notificationSettingsHref()}
            state={{ fromList: true }}
            onClick={onDismiss}
          >
            Odaberi obavijesti
          </PublicTransitionLink>
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={onDismiss}
          className="min-h-11 rounded-full px-4"
        >
          Ne sada
        </Button>
      </div>
    </aside>
  );
}

function wasPromptDismissed(): boolean {
  const value = Number(localStorage.getItem(DISMISSAL_KEY));

  if (!Number.isFinite(value) || value <= Date.now()) {
    localStorage.removeItem(DISMISSAL_KEY);

    return false;
  }

  return true;
}

function canShowPrompt(): boolean {
  return !wasPromptDismissed() && !sessionStorage.getItem(SESSION_KEY);
}

function watchInteraction(markInteraction: () => void): () => void {
  const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;

  for (const eventName of events) {
    addEventListener(eventName, markInteraction, { once: true, passive: true });
  }

  return () => {
    for (const eventName of events) removeEventListener(eventName, markInteraction);
  };
}

function watchEngagement(show: () => void): () => void {
  let remainingMs = ENGAGEMENT_MS;
  let startedAt = performance.now();
  let timeout: ReturnType<typeof setTimeout> | undefined;

  const schedule = () => {
    if (timeout) clearTimeout(timeout);

    if (document.visibilityState !== "visible") {
      remainingMs = Math.max(0, remainingMs - (performance.now() - startedAt));

      return;
    }

    startedAt = performance.now();
    timeout = setTimeout(show, remainingMs);
  };

  schedule();
  document.addEventListener("visibilitychange", schedule);

  return () => {
    if (timeout) clearTimeout(timeout);
    document.removeEventListener("visibilitychange", schedule);
  };
}
