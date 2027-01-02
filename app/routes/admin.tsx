import { useState } from "react";
import { Form, href, Link, matchPath, Outlet, useLocation, useMatches } from "react-router";

import {
  ArrowLeft,
  BellRing,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Clock,
  ContactRound,
  DraftingCompass,
  HelpCircle,
  LogOut,
  Newspaper,
  PanelLeft,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { z } from "zod";

import { SiteLogo } from "#app/components/icons/site-logo";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { Button } from "#app/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "#app/components/ui/sheet";
import type { Access } from "#app/features/auth/access";
import { adminAuthMiddleware } from "#app/features/auth/admin-auth-middleware.server";
import { adminUserContext } from "#app/features/auth/auth-context";
import { canOpen } from "#app/features/auth/auth-routes";
import { AdminPresence } from "#app/features/auth/online-admins";
import { countWaitingNames } from "#app/features/posts/admin/event-admin.server";
import { adminEventsHref } from "#app/features/posts/post-routes";
import { getLastSaved } from "#app/features/prayer-times/prayer-times.server";
import { countAdminQuestions } from "#app/features/qa/qa.server";
import { ThemeToggle } from "#app/features/theme/components/theme-toggle";
import { SITE_NAME } from "#app/lib/branding";
import { cn } from "#app/lib/cn";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { prisma } from "#app/server/db.server";

import type { Route } from "./+types/admin";

export function meta() {
  return buildNoindexMeta("Admin panel", ROBOTS_NOINDEX_NOFOLLOW);
}

export const middleware: Route.MiddlewareFunction[] = [adminAuthMiddleware];

export async function loader({ context }: Route.LoaderArgs) {
  const user = context.get(adminUserContext);
  const [pendingQuestionCount, waitingNameCount, activeAnnouncementCount, prayerTimes] =
    await Promise.all([
      user.permissions.includes("questions") ? countAdminQuestions("neodgovorena") : 0,
      user.permissions.includes("content") ? countWaitingNames() : 0,
      user.permissions.includes("content")
        ? prisma.siteAnnouncement.count({ where: { isActive: true } })
        : 0,
      user.permissions.includes("prayer-times") ? getLastSaved() : null,
    ]);

  return {
    access: { permissions: user.permissions, administrator: user.administrator },
    user: { email: user.email, name: user.name },
    pendingQuestionCount,
    waitingNameCount,
    hasActiveAnnouncement: activeAnnouncementCount > 0,
    checkSabah: prayerTimes?.checkSabah ?? false,
  };
}

export default function AdminLayout({ loaderData }: Pick<Route.ComponentProps, "loaderData">) {
  const { user, ...navigation } = loaderData;
  const { pathname } = useLocation();

  return (
    <div className="admin-shell bg-background min-h-dvh min-[72rem]:grid min-[72rem]:grid-cols-[15rem_minmax(0,1fr)] print:!block">
      <aside className="bg-card border-border sticky top-0 hidden h-dvh overflow-y-auto border-r px-3 py-6 min-[72rem]:block print:!hidden">
        <div className="mb-6 flex items-baseline gap-2 px-2">
          <SiteLogo />
          <span className="font-display text-lg font-bold">Admin panel</span>
        </div>
        <AdminNavigation {...navigation} />
      </aside>
      <div className="min-w-0">
        <header className="border-border/60 bg-background/95 sticky top-0 z-30 border-b backdrop-blur-lg print:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-1 px-2 py-2 sm:gap-3 sm:px-4 sm:py-3">
            <div className="flex min-w-0 items-center gap-1 sm:gap-3">
              <MobileAdminMenu key={pathname} {...navigation} />
              <Button asChild variant="ghost" size="icon" className="size-11 shrink-0">
                <Link to={href("/")} aria-label="Nazad na javnu stranicu" title="Javna stranica">
                  <ArrowLeft className="size-5" aria-hidden="true" />
                </Link>
              </Button>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold sm:text-lg">Admin panel</p>
                <p className="text-muted-foreground hidden truncate text-xs md:block">
                  Upravljanje za {SITE_NAME}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 sm:gap-3">
              <AdminPresence />
              <span className="text-muted-foreground hidden max-w-56 truncate text-sm sm:block">
                {user.name ?? user.email}
              </span>
              <ThemeToggle className="size-11" />
              <Form method="post" action={href("/odjava")}>
                <Button
                  type="submit"
                  variant="outline"
                  className="h-11 rounded-full max-sm:w-11 max-sm:p-0"
                  title="Odjava"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  <span className="max-sm:sr-only">Odjava</span>
                </Button>
              </Form>
            </div>
          </div>
        </header>
        <Outlet />
      </div>
    </div>
  );
}

type AdminNavigationProps = {
  access: Access;
  hasActiveAnnouncement: boolean;
  pendingQuestionCount: number;
  /** Full names an editor still decides about. */
  waitingNameCount: number;
  checkSabah: boolean;
};

function MobileAdminMenu(navigation: AdminNavigationProps) {
  const [open, setOpen] = useState(false);
  const { pendingQuestionCount, waitingNameCount } = navigation;
  const count = pendingQuestionCount + waitingNameCount;
  const waiting = [
    pendingQuestionCount > 0 ? questionsLabel(pendingQuestionCount) : null,
    waitingNameCount > 0 ? namesLabel(waitingNameCount) : null,
  ].filter(Boolean);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="relative size-11 shrink-0 rounded-full min-[72rem]:hidden"
          aria-label={["Admin meni", ...waiting].join(", ")}
        >
          <PanelLeft aria-hidden="true" className="size-5" />
          {count > 0 && (
            <span
              aria-hidden="true"
              className="bg-primary text-primary-foreground absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums"
            >
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        aria-describedby={undefined}
        className="w-[min(88vw,21rem)] gap-2 overflow-y-auto px-3 pb-6"
      >
        <SheetHeader className="px-2 pr-10">
          <SheetTitle className="font-display text-xl">Admin panel</SheetTitle>
        </SheetHeader>
        <AdminNavigation {...navigation} onNavigate={() => setOpen(false)} />
        <Link
          className="text-primary mt-auto flex min-h-11 items-center gap-2 px-3 text-sm font-medium"
          to={href("/")}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Javna stranica
        </Link>
      </SheetContent>
    </Sheet>
  );
}

/** What the pages of one post load, when that post is an event. */
const EventPageData = z.union([
  z.object({ type: z.literal("dogadjaj") }),
  z.object({ post: z.object({ type: z.literal("dogadjaj") }) }),
]);

/** All posts share a form and a preview, but an event belongs to the events in the menu. */
function useSectionPath(): string {
  const { pathname } = useLocation();
  const isEvent = useMatches().some(
    ({ loaderData }) => EventPageData.safeParse(loaderData).success,
  );

  return isEvent ? adminEventsHref() : pathname;
}

const questionsLabel = (count: number) => `neodgovorenih pitanja: ${count}`;
const namesLabel = (count: number) => `imena koja čekaju: ${count}`;

type MenuItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  badgeCount?: number;
  badgeLabel?: string;
  activeIndicator?: string | null;
  reminder?: string | null;
};

function AdminNavigation({
  access,
  hasActiveAnnouncement,
  pendingQuestionCount,
  waitingNameCount,
  checkSabah,
  onNavigate,
}: AdminNavigationProps & { onNavigate?: () => void }) {
  const sectionPath = useSectionPath();
  const groups: { title: string; items: MenuItem[] }[] = [
    {
      title: "Sadržaj",
      items: [
        { to: href("/admin/objave"), label: "Objave", icon: Newspaper },
        {
          to: adminEventsHref(),
          label: "Događaji",
          icon: CalendarCheck,
          badgeCount: waitingNameCount,
          badgeLabel: namesLabel(waitingNameCount),
        },
        { to: href("/admin/vazni-datumi"), label: "Važni datumi", icon: CalendarDays },
        { to: href("/admin/vodic"), label: "Vodič", icon: BookOpen },
        {
          to: href("/admin/obavijesna-traka"),
          label: "Obavijesna traka",
          icon: BellRing,
          activeIndicator: hasActiveAnnouncement ? "Aktivna" : null,
        },
      ],
    },
    {
      title: "Džemat",
      items: [
        { to: href("/admin/projekti"), label: "Projekti", icon: DraftingCompass },
        {
          to: href("/admin/pitanja"),
          label: "Pitanja",
          icon: HelpCircle,
          badgeCount: pendingQuestionCount,
          badgeLabel: questionsLabel(pendingQuestionCount),
        },
        {
          to: href("/admin/namazi"),
          label: "Namazi u džamiji",
          icon: Clock,
          reminder: checkSabah ? "Provjerite sabah" : null,
        },
        { to: href("/admin/kontakt"), label: "Kontakt", icon: ContactRound },
      ],
    },
    {
      title: "Upravljanje korisnicima",
      items: [
        { to: href("/admin/korisnici"), label: "Korisnici", icon: Users },
        { to: href("/admin/uloge"), label: "Uloge", icon: ShieldCheck },
      ],
    },
  ];
  const visibleGroups = groups
    .map(({ title, items }) => ({ title, items: items.filter((item) => canOpen(access, item.to)) }))
    .filter((group) => group.items.length > 0);

  return (
    <nav aria-label="Admin sekcije" className="flex flex-col gap-5">
      {visibleGroups.map(({ title, items }) => (
        <div key={title}>
          {visibleGroups.length > 1 ? (
            <p
              aria-hidden="true"
              className="text-muted-foreground mb-1.5 px-3 text-xs font-semibold tracking-wide uppercase"
            >
              {title}
            </p>
          ) : null}
          <ul aria-label={visibleGroups.length > 1 ? title : undefined} className="space-y-0.5">
            {items.map((item) => (
              <li key={item.to}>
                <AdminTab
                  {...item}
                  onNavigate={onNavigate}
                  isActive={matchPath({ path: item.to, end: false }, sectionPath) !== null}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <SegmentErrorBoundary
      error={error}
      tone="admin"
      backTo={href("/admin")}
      backLabel="Nazad na admin panel"
    />
  );
}

function AdminTab({
  isActive,
  onNavigate,
  to,
  label,
  icon: Icon,
  badgeCount,
  badgeLabel,
  activeIndicator,
  reminder,
}: MenuItem & { isActive: boolean; onNavigate?: () => void }) {
  const showBadge = badgeCount !== undefined && badgeCount > 0;
  const dotLabel = reminder ?? activeIndicator;

  return (
    <Link
      onClick={onNavigate}
      to={to}
      aria-current={isActive ? "page" : undefined}
      aria-label={
        showBadge && badgeLabel
          ? `${label}, ${badgeLabel}`
          : dotLabel
            ? `${label}, ${dotLabel.toLowerCase()}`
            : undefined
      }
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
        isActive
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {label}
      {dotLabel ? (
        <span
          className={cn("h-2 w-2 rounded-full", reminder ? "bg-secondary" : "bg-primary")}
          title={dotLabel}
          aria-hidden="true"
        />
      ) : null}
      {showBadge ? (
        <span
          className="bg-primary/10 text-primary inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums"
          title={badgeLabel}
        >
          {badgeCount > 99 ? "99+" : badgeCount}
        </span>
      ) : null}
    </Link>
  );
}
