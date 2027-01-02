import { href, Outlet } from "react-router";

import { SiteFooter } from "#app/components/layout/site-footer";
import { SiteHeader } from "#app/components/layout/site-header";
import { AnnouncementBar } from "#app/features/announcements/components/announcement-bar";
import { getActiveAnnouncement } from "#app/features/announcements/site-announcement.server";
import { getCurrentUser } from "#app/features/auth/auth.server";
import { hasPublicGuides } from "#app/features/guides/guides.server";
import { hasPublicProjects } from "#app/features/projects/public-projects.server";
import { NotificationSettingsLink } from "#app/features/web-push/components/notification-settings-link";
import { WebPushPrompt } from "#app/features/web-push/components/web-push-prompt";
import { WebPushProvider } from "#app/features/web-push/web-push";
import { useRootLoaderData } from "#app/lib/root-loader-data";
import {
  PublicSectionViewTransition,
  PublicViewTransitionProvider,
} from "#app/platform/view-transitions/public-view-transition-provider";
import { env } from "#app/server/env.server";

import type { Route } from "./+types/_public";

export async function loader({ request }: Route.LoaderArgs) {
  const environment = env();

  const [announcement, currentUser, showProjects, hasGuides] = await Promise.all([
    getActiveAnnouncement(),
    getCurrentUser(request),
    hasPublicProjects(),
    hasPublicGuides(),
  ]);

  return {
    announcement,
    expandBanner: announcement?.id === new URL(request.url).searchParams.get("obavijest"),
    navigation: { showProjects, hasGuides },
    cloudflareWebAnalyticsToken: environment.CLOUDFLARE_WEB_ANALYTICS_TOKEN,
    canEditContent: currentUser?.permissions.includes("content") ?? false,
    canEditProjects: currentUser?.permissions.includes("projects") ?? false,
    isStaffLoggedIn: currentUser !== null,
  };
}

export default function PublicLayout({ loaderData }: Route.ComponentProps) {
  const rootData = useRootLoaderData();
  // A full alert can be taller than the screen. Only the compact bar stays pinned.
  const announcement = (
    <AnnouncementBar
      announcement={loaderData.announcement}
      expanded={loaderData.expandBanner}
      className="public-announcement-shell relative"
    />
  );

  return (
    <PublicViewTransitionProvider>
      <WebPushProvider config={rootData?.webPush ?? { enabled: false }}>
        <div className="public-shell bg-background text-foreground relative flex min-h-dvh flex-col">
          {loaderData.expandBanner ? announcement : null}
          <SiteHeader
            announcement={loaderData.expandBanner ? null : announcement}
            navigation={loaderData.navigation}
            adminHref={loaderData.isStaffLoggedIn ? href("/admin") : href("/prijava")}
          />

          <PublicSectionViewTransition>
            <div className="flex flex-1 flex-col">
              <div className="flex-1">
                <Outlet />
              </div>

              <SiteFooter notificationSettings={<NotificationSettingsLink />} />
            </div>
          </PublicSectionViewTransition>
          <WebPushPrompt />

          {loaderData.cloudflareWebAnalyticsToken ? (
            <script
              defer
              src="https://static.cloudflareinsights.com/beacon.min.js"
              data-cf-beacon={JSON.stringify({
                token: loaderData.cloudflareWebAnalyticsToken,
              })}
            />
          ) : null}
        </div>
      </WebPushProvider>
    </PublicViewTransitionProvider>
  );
}
