import type { ReactNode } from "react";

import { motion } from "motion/react";

import { SiteFooter } from "#app/components/layout/site-footer";
import { SiteHeader, type NavigationContent } from "#app/components/layout/site-header";
import { AnnouncementBar } from "#app/features/announcements/components/announcement-bar";
import { sectionReveal, softFade, useEntranceMotion } from "#app/lib/motion";

type PublicAuthShellProps = {
  announcement: { message: string } | null;
  navigation: NavigationContent;
  title: string;
  description: ReactNode;
  children: ReactNode;
};

export function PublicAuthShell({
  announcement,
  navigation,
  title,
  description,
  children,
}: PublicAuthShellProps) {
  const headingMotion = useEntranceMotion(softFade);
  const formMotion = useEntranceMotion(sectionReveal);

  return (
    <div className="public-shell bg-background text-foreground relative flex min-h-screen flex-col">
      <SiteHeader
        navigation={navigation}
        announcement={
          <AnnouncementBar
            className="public-announcement-shell relative"
            announcement={announcement}
          />
        }
      />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-md space-y-6 px-4 py-6 sm:py-14">
          <motion.header {...headingMotion} className="space-y-2">
            <h1 className="font-display text-foreground text-2xl leading-tight font-semibold text-balance sm:text-3xl">
              {title}
            </h1>
            <p className="text-muted-foreground leading-relaxed text-pretty">{description}</p>
          </motion.header>

          <motion.div
            {...formMotion}
            className="border-border/70 bg-card rounded-2xl border p-4 shadow-sm sm:p-6"
          >
            {children}
          </motion.div>
        </div>
      </main>

      <div className="hidden sm:block">
        <SiteFooter />
      </div>
    </div>
  );
}
