import { useEffect } from "react";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  data,
  isRouteErrorResponse,
  useLoaderData,
} from "react-router";

import interLatinWghtNormal from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import loraLatinWghtNormal from "@fontsource-variable/lora/files/lora-latin-wght-normal.woff2?url";
import { MotionConfig } from "motion/react";

import { RootErrorBoundary } from "#app/components/layout/root-error-boundary";
import { Toaster, useToast } from "#app/components/ui/sonner";
import { cleanUpSignups } from "#app/features/posts/signups/signup-cleanup.server";
import { PWA_MANIFEST_PATH, PWA_THEME_COLOR } from "#app/features/pwa/pwa-config";
import {
  LaunchScreen,
  LaunchScreenInitScript,
  PWA_LAUNCH_IMAGES,
} from "#app/features/pwa/pwa-launch-screen";
import { ServiceWorkerRegistration } from "#app/features/pwa/register-service-worker";
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_COOKIE_NAME,
  THEME_STORAGE_KEY,
} from "#app/features/theme/theme";
import { getThemePreference } from "#app/features/theme/theme.server";
import { remindersEnabled } from "#app/features/web-push/reminder-clock.server";
import { resumeNotifications } from "#app/features/web-push/reminders.server";
import { BRAND_FAVICON_URL, BRAND_LOGO_PNG_URL } from "#app/lib/brand-assets";
import { formatPageTitle } from "#app/lib/branding";
import { env } from "#app/server/env.server";
import { getToast } from "#app/server/toast.server";

import type { Route } from "./+types/root";
import "./styles/launch-screen.css";
import "./styles/tailwind.css";
import "./styles/view-transitions.css";

export const links: Route.LinksFunction = () => [
  { rel: "manifest", href: PWA_MANIFEST_PATH },
  { rel: "icon", href: "/favicon-32x32.png?v=3", type: "image/png", sizes: "32x32" },
  { rel: "icon", href: BRAND_LOGO_PNG_URL, type: "image/png", sizes: "512x512" },
  { rel: "icon", href: BRAND_FAVICON_URL, type: "image/svg+xml" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=3" },
  ...PWA_LAUNCH_IMAGES.map(({ href, media }) => ({
    rel: "apple-touch-startup-image",
    href,
    media,
  })),
  {
    rel: "preload",
    href: interLatinWghtNormal,
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  },
  {
    rel: "preload",
    href: loraLatinWghtNormal,
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  },
];

/** Names the error page. Every other page names itself. */
export function meta({ error }: Route.MetaArgs) {
  if (!error) return [];

  const isNotFound = isRouteErrorResponse(error) && error.status === 404;

  return [
    { title: formatPageTitle(isNotFound ? "Stranica nije pronađena" : "Došlo je do greške") },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  resumeNotifications();
  cleanUpSignups();

  const { toast, headers } = await getToast(request);
  const environment = env();
  const themePreference = getThemePreference(request);

  return data(
    {
      siteUrl: environment.APP_URL,
      webPush: {
        enabled: environment.WEB_PUSH_ENABLED,
        remindersEnabled: remindersEnabled(),
        vapidPublicKey: environment.WEB_PUSH_ENABLED
          ? environment.WEB_PUSH_VAPID_PUBLIC_KEY
          : undefined,
      },
      themePreference,
      toast,
    },
    {
      headers: headers ?? undefined,
    },
  );
}

export function headers({ loaderHeaders }: Route.HeadersArgs) {
  return loaderHeaders;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const loaderData = useLoaderData<typeof loader>();
  const themePreference = loaderData?.themePreference ?? DEFAULT_THEME_PREFERENCE;

  // Browser tests wait for this before they use a page.
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);

  return (
    <html
      lang="bs-BA"
      data-hydrated="false"
      className={themePreference === "dark" ? "dark" : undefined}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="color-scheme" content="light dark" />
        <meta name="theme-color" content={PWA_THEME_COLOR} />
        {/* An iPhone shows the launch image only with this older tag. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <ThemeInitScript />
        <LaunchScreenInitScript />
        <Meta />
        <Links />
      </head>
      <body className="bg-background text-foreground">
        <LaunchScreen />
        {children}
        <ServiceWorkerRegistration />
        <Toaster />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function ThemeInitScript() {
  const code = `
(() => {
  try {
    const storageKey = ${JSON.stringify(THEME_STORAGE_KEY)};
    const cookieName = ${JSON.stringify(THEME_COOKIE_NAME)};
    const stored = localStorage.getItem(storageKey);
    const cookieRaw = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(cookieName + "="))
      ?.split("=")[1];
    const cookie = cookieRaw ? decodeURIComponent(cookieRaw) : null;
    const explicit = stored === "dark" || stored === "light"
      ? stored
      : (cookie === "dark" || cookie === "light" ? cookie : null);
    const prefersDark = window.matchMedia
      && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const theme = explicit ?? (prefersDark ? "dark" : "light");

    document.documentElement.classList.toggle("dark", theme === "dark");
  } catch {
  }
})();
`.trim();

  // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- static inline script
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}

export default function App() {
  const { toast } = useLoaderData<typeof loader>();

  useToast(toast);

  return (
    <MotionConfig reducedMotion="user">
      <Outlet />
    </MotionConfig>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <RootErrorBoundary error={error} />;
}
