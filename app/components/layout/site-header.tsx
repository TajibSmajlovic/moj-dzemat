import { useRef, useState } from "react";
import { href, Link, useLocation } from "react-router";

import {
  BookOpen,
  ContactRound,
  DraftingCompass,
  HelpCircle,
  Home,
  LockKeyhole,
  Newspaper,
  type LucideIcon,
} from "lucide-react";
import { useMotionValueEvent, useScroll } from "motion/react";

import { SiteLogo } from "#app/components/icons/site-logo";
import { SocialLinks } from "#app/components/layout/social-links";
import { Button } from "#app/components/ui/button";
import { ThemeToggle } from "#app/features/theme/components/theme-toggle";
import { dzemat, PRODUCT_NAME } from "#app/lib/branding";
import { cn } from "#app/lib/cn";
import { NavigationProgress } from "#app/platform/view-transitions/navigation-progress";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

export type NavigationContent = {
  /** The link appears with the first published project. */
  showProjects: boolean;
  /** Until the first guide is published, the page holds only questions and answers. */
  hasGuides: boolean;
};

type NavigationItem = {
  label: string;
  short?: string;
  to: string;
  /** Pages that belong to this item under another address. */
  alsoUnder?: string;
  Icon: LucideIcon;
};

function navigationItems({ showProjects, hasGuides }: NavigationContent): NavigationItem[] {
  return [
    { label: "Početna", to: href("/"), Icon: Home },
    { label: "Objave", to: href("/objave"), alsoUnder: "/dolazim/", Icon: Newspaper },
    ...(showProjects ? [{ label: "Projekti", to: href("/projekti"), Icon: DraftingCompass }] : []),
    {
      ...(hasGuides
        ? { label: "Vodič", Icon: BookOpen }
        : { label: "Pitanja i odgovori", short: "Pitanja", Icon: HelpCircle }),
      to: href("/vodic"),
      alsoUnder: "/pitanja-i-odgovori/",
    },
    { label: "Kontakt", to: href("/kontakt"), Icon: ContactRound },
  ];
}

const headerButton =
  "size-[44px] lg:size-10 rounded-full border-border bg-background shadow-xs hover:bg-accent backdrop-blur-none dark:border-input dark:bg-input/30 dark:shadow-xs";

function Navigation({ mobile = false, content }: { mobile?: boolean; content: NavigationContent }) {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label={mobile ? "Mobilna navigacija" : "Glavna navigacija"}
      className={
        mobile
          ? cn(
              "public-mobile-nav bg-card border-border/70 @container fixed inset-x-1.5 bottom-[calc(0.375rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl gap-0.5 rounded-full border p-1 shadow-md lg:hidden",
              content.showProjects ? "grid-cols-10" : "grid-cols-4",
            )
          : "border-border/70 bg-card/75 hidden items-center gap-1 rounded-full border p-1 shadow-sm lg:flex"
      }
    >
      {navigationItems(content).map((item) => {
        const { label, short = label, to, alsoUnder, Icon } = item;
        const active =
          pathname === to ||
          pathname.startsWith(`${to}/`) ||
          (alsoUnder !== undefined && pathname.startsWith(alsoUnder));

        return (
          <PublicTransitionLink
            key={to}
            to={to}
            prefetch="intent"
            aria-current={active ? "page" : undefined}
            className={cn(
              "focus-visible:ring-ring flex min-w-0 items-center justify-center gap-1 rounded-full font-medium transition-colors focus-visible:ring-2",
              mobile
                ? "min-h-12 flex-col px-0.5 py-1 text-xs @max-[16rem]:min-h-[max(44px,1.75rem)] @max-[16rem]:flex-row @max-[16rem]:py-0 @max-[16rem]:[&_svg]:size-[20px]"
                : cn("h-9 gap-2 text-sm", content.showProjects ? "px-2.5" : "px-3.5"),
              // Enlarged text folds the bar into rows of two. Five links need a third row,
              // so each keeps only the height a finger needs.
              mobile &&
                (content.showProjects
                  ? "col-span-2 @max-[16rem]:col-span-5 @max-[16rem]:min-h-[44px]"
                  : "@max-[16rem]:col-span-2"),
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent/70 hover:text-primary active:bg-accent",
            )}
          >
            <Icon aria-hidden="true" className={mobile ? "size-5" : "size-4"} />
            {/* With five links the full label would push the džemat name onto a second line. */}
            {mobile || content.showProjects ? short : label}
          </PublicTransitionLink>
        );
      })}
    </nav>
  );
}

function useTuckedHeader() {
  const { scrollY } = useScroll();
  const lastRef = useRef(0);
  const [tucked, setTucked] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    if (y > 0 && Math.abs(y - lastRef.current) < 8) return;
    setTucked(y > 110 && y > lastRef.current);
    lastRef.current = Math.max(y, 0);
  });

  return tucked;
}

export function SiteHeader({
  adminHref = href("/prijava"),
  announcement,
  navigation,
}: {
  adminHref?: string;
  announcement?: React.ReactNode;
  navigation: NavigationContent;
}) {
  const tucked = useTuckedHeader();
  const signedIn = adminHref === href("/admin");
  const label = signedIn ? "Otvori admin panel" : "Prijava za administratore";

  return (
    <>
      <div className="pointer-events-none sticky top-0 z-40 [&>*]:pointer-events-auto">
        {announcement}
        <header
          data-tucked={tucked}
          className="public-site-header border-border/50 bg-background/85 relative border-b backdrop-blur-lg"
        >
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-[min(3vw,0.75rem)] py-2.5 sm:px-4 sm:py-3">
            <BrandLink />
            <div className="flex shrink-0 items-center gap-1">
              <Navigation content={navigation} />
              <SocialLinks headerButton={headerButton} />
              <ThemeToggle className={headerButton} iconClassName="text-foreground" />
              <Button
                asChild
                variant="outline"
                size="icon"
                className={cn(
                  headerButton,
                  signedIn && "text-primary bg-primary/10 border-primary/40",
                )}
              >
                <Link to={adminHref} aria-label={label} title={label} prefetch="intent">
                  <LockKeyhole aria-hidden="true" className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
          <NavigationProgress />
        </header>
      </div>
      <Navigation mobile content={navigation} />
    </>
  );
}

function BrandLink() {
  return (
    <PublicTransitionLink
      to={href("/")}
      className="focus-visible:ring-ring flex min-w-0 items-center gap-[min(2.5vw,0.625rem)] overflow-hidden rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:gap-3"
    >
      <SiteLogo className="h-[min(12vw,40px)] shrink-0 sm:h-12" />
      <span className="flex min-w-0 flex-col leading-none">
        <span className="font-display min-w-0 text-sm leading-tight min-[26rem]:text-base sm:text-lg">
          <span className="text-foreground font-bold">{PRODUCT_NAME}</span>
          <span
            className="text-muted-foreground mx-1.5 hidden font-medium sm:inline"
            aria-hidden="true"
          >
            ·
          </span>
          <span className="text-primary block text-[0.95em] font-semibold sm:inline">
            {" "}
            {dzemat.name}
          </span>
        </span>
        <span className="text-muted-foreground mt-0.5 text-xs max-[26rem]:sr-only">
          <span>{dzemat.tagline}</span>
        </span>
      </span>
    </PublicTransitionLink>
  );
}
