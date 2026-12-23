import { Bell } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { notificationSettingsHref } from "#app/features/web-push/preferences";
import { useWebPush } from "#app/features/web-push/web-push";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

/** The permanent way to the settings, left out where the džemat sends no notifications. */
export function NotificationSettingsLink() {
  const { state } = useWebPush();

  if (state === "hidden") return null;

  return (
    <Button asChild variant="link" className="h-auto min-h-11 max-w-full px-0 whitespace-normal">
      <PublicTransitionLink to={notificationSettingsHref()} state={{ fromList: true }}>
        <Bell className="size-4" aria-hidden="true" />
        Postavke obavijesti
      </PublicTransitionLink>
    </Button>
  );
}
