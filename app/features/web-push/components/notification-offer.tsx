import { BellPlus } from "lucide-react";

import { Button } from "#app/components/ui/button";
import {
  CATEGORY_TEXT,
  notificationSettingsHref,
  type Category,
} from "#app/features/web-push/preferences";
import { useWebPush, type WebPushState } from "#app/features/web-push/web-push";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

const SUBSCRIBABLE_STATES = new Set<WebPushState>(["ready", "enable-failed", "install-required"]);

/**
   A short way to the settings page from content a visitor may want to hear
   about. Shown only to those who can receive that kind and do not yet.
 */
export function NotificationOffer({ category, label }: { category: Category; label: string }) {
  const { state, preferences, remindersEnabled } = useWebPush();
  const missing = state === "enabled" && !preferences[category];
  const available = category !== "reminders" || remindersEnabled;

  if (!available || !(missing || SUBSCRIBABLE_STATES.has(state))) return null;

  return (
    <Button asChild variant="outline" className="min-h-11 rounded-full px-4">
      <PublicTransitionLink
        to={notificationSettingsHref(category)}
        state={{ fromList: true }}
        aria-label={`${label}: ${CATEGORY_TEXT[category].label}`}
      >
        <BellPlus className="text-primary size-4" aria-hidden="true" />
        {label}
      </PublicTransitionLink>
    </Button>
  );
}
