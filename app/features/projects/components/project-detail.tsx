import type { ReactNode } from "react";

import { ContributionPanel } from "#app/features/projects/components/contribution-panel";
import { FundingSummary } from "#app/features/projects/components/funding-summary";
import { PhaseStatusBadge } from "#app/features/projects/components/phase-status-badge";
import {
  ProjectGallery,
  type GalleryImage,
} from "#app/features/projects/components/project-gallery";
import { ProjectStatusBadge } from "#app/features/projects/components/project-status-badge";
import { phaseDateText } from "#app/features/projects/project-progress";
import { projectImageHref } from "#app/features/projects/project-routes";
import type { PhaseStatus } from "#app/features/projects/project-status";
import type { ProjectPageData } from "#app/features/projects/public-projects.server";
import { cn } from "#app/lib/cn";
import { dateToYmd, formatYmdLong } from "#app/lib/date";

type ProjectDetailProps = {
  project: ProjectPageData;
  /** Cards of the linked posts; the route owns them because posts are another feature. */
  news: ReactNode;
  /** Photos of the linked posts, shown after the project's own. */
  newsPhotos: GalleryImage[];
};

/** The project page in reading order. Sections without content are left out. */
export function ProjectDetail({ project, news, newsPhotos }: ProjectDetailProps) {
  const { cover, funding, contributions, phases } = project;
  const gallery: GalleryImage[] = [
    ...project.photos.map((photo) => ({
      id: photo.id,
      src: projectImageHref(photo.id),
      altText: photo.altText,
      title: project.name,
    })),
    ...newsPhotos,
  ];

  return (
    <article className="space-y-8 sm:space-y-10">
      <header>
        {cover ? (
          <img
            src={projectImageHref(cover.id)}
            alt={cover.altText ?? ""}
            width={cover.width}
            height={cover.height}
            fetchPriority="high"
            className="bg-muted mb-5 aspect-video w-full rounded-2xl object-cover"
          />
        ) : null}
        <h1 className="font-display text-foreground text-2xl leading-tight font-bold text-balance wrap-anywhere sm:text-4xl">
          {project.name}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ProjectStatusBadge status={project.status} />
          <ProjectDates project={project} />
        </div>
      </header>

      {funding ? <FundingSummary funding={funding} fundraising={project.fundraising} /> : null}
      {contributions.length > 0 ? <ContributionPanel methods={contributions} /> : null}

      {project.body ? (
        <Section title="O projektu">
          <div
            className="prose prose-stone prose-headings:text-foreground prose-h2:mt-6 prose-h2:mb-2 prose-h2:text-lg prose-h3:mt-5 prose-h3:mb-2 prose-h3:text-base prose-a:text-primary prose-strong:text-foreground dark:prose-invert dark:prose-a:text-primary text-foreground/90 prose-a:underline-offset-4 max-w-prose min-w-0 leading-[1.8] wrap-anywhere"
            // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- sanitized on write
            dangerouslySetInnerHTML={{ __html: project.body }}
          />
        </Section>
      ) : null}

      {phases.length > 0 ? (
        <Section title="Faze projekta">
          <ol className="border-border ml-2 space-y-6 border-l-2 pl-5">
            {phases.map((phase) => (
              <Phase key={phase.id} phase={phase} />
            ))}
          </ol>
        </Section>
      ) : null}

      {news ? <Section title="Novosti">{news}</Section> : null}

      {gallery.length > 0 ? (
        <Section title="Galerija">
          <ProjectGallery images={gallery} />
        </Section>
      ) : null}
    </article>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="font-display text-foreground mb-4 text-xl font-semibold sm:text-2xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

function ProjectDates({ project }: { project: ProjectPageData }) {
  const { startsOn, plannedEndOn, status } = project;
  const parts = [
    startsOn ? `Početak: ${formatYmdLong(dateToYmd(startsOn))}` : null,
    plannedEndOn && status !== "completed"
      ? `Planirani završetak: ${formatYmdLong(dateToYmd(plannedEndOn))}`
      : null,
  ].filter((part) => part !== null);

  return parts.length > 0 ? (
    <p className="text-muted-foreground text-sm">{parts.join(" · ")}</p>
  ) : null;
}

/** The badge beside the name says the same in words. */
const PHASE_DOT: Record<PhaseStatus, string> = {
  planned: "bg-background",
  active: "bg-secondary",
  completed: "bg-primary",
};

function Phase({ phase }: { phase: ProjectPageData["phases"][number] }) {
  const date = phaseDateText(phase);

  return (
    <li className="relative">
      <span
        aria-hidden="true"
        className={cn(
          "border-background ring-border absolute top-1.5 -left-[1.75rem] size-3.5 rounded-full border-2 ring-1",
          PHASE_DOT[phase.status],
        )}
      />
      <h3 className="text-foreground font-semibold wrap-anywhere">{phase.name}</h3>
      <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
        <PhaseStatusBadge status={phase.status} />
        {date}
      </div>
      {phase.description ? (
        <p className="text-foreground/85 mt-2 text-sm leading-6 wrap-anywhere whitespace-pre-line">
          {phase.description}
        </p>
      ) : null}
    </li>
  );
}
