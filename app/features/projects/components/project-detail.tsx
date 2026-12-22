import type { ReactNode } from "react";

import { Images } from "lucide-react";

import { useLightbox } from "#app/components/media/media-lightbox";
import { ShowMore } from "#app/components/ui/show-more";
import { ContributionPanel } from "#app/features/projects/components/contribution-panel";
import { FundingSummary } from "#app/features/projects/components/funding-summary";
import {
  ProjectGallery,
  type GalleryImage,
} from "#app/features/projects/components/project-gallery";
import { ProjectPhases } from "#app/features/projects/components/project-phases";
import { ProjectStatusBadge } from "#app/features/projects/components/project-status-badge";
import { projectHref, projectImageHref } from "#app/features/projects/project-routes";
import type { ProjectPageData } from "#app/features/projects/public-projects.server";
import { cn } from "#app/lib/cn";
import { dateToYmd, formatYmdLong } from "#app/lib/date";
import { splitOpening } from "#app/lib/plain-text-html";
import { MovingPhoto } from "#app/platform/view-transitions/moving-photo";
import { usePublicTransitionOf } from "#app/platform/view-transitions/public-view-transition-provider";
import { photoOverlayName } from "#app/platform/view-transitions/view-transition-model";

type ProjectDetailProps = {
  project: ProjectPageData;
  /** Cards of the linked posts; the route owns them because posts are another feature. */
  news: ReactNode;
  /** Shown beside the heading of the news. */
  newsAction?: ReactNode;
  /** Photos of the linked posts, shown after the project's own. */
  newsPhotos: GalleryImage[];
};

/** The project page in reading order. Sections without content are left out. */
export function ProjectDetail({ project, news, newsAction, newsPhotos }: ProjectDetailProps) {
  const { cover, funding, contributions, phases } = project;
  const transition = usePublicTransitionOf(projectHref(project.slug));
  const toGalleryImage = (photo: ProjectPageData["photos"][number]): GalleryImage => ({
    id: photo.id,
    src: projectImageHref(photo.id),
    altText: photo.altText,
    title: project.name,
  });
  const coverPhoto = cover && toGalleryImage(cover);
  const gallery = [...project.photos.map((photo) => toGalleryImage(photo)), ...newsPhotos];
  const photos = coverPhoto ? [coverPhoto, ...gallery] : gallery;
  const { open, lightbox } = useLightbox(
    photos.map((photo) => ({
      kind: "image" as const,
      key: photo.id,
      src: photo.src,
      alt: photo.altText ?? photo.title,
      caption: photo.altText ?? photo.title,
    })),
  );

  return (
    <article className="space-y-8 sm:space-y-10">
      <header>
        {coverPhoto ? (
          <button
            type="button"
            onClick={(event) => open(0, event.currentTarget)}
            className="focus-visible:ring-ring relative mb-5 block w-full cursor-zoom-in overflow-hidden rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
          >
            <MovingPhoto src={coverPhoto.src}>
              <img
                src={coverPhoto.src}
                alt={coverPhoto.altText ?? ""}
                fetchPriority="high"
                className="bg-muted aspect-video w-full rounded-2xl object-cover"
              />
            </MovingPhoto>
            {photos.length > 1 ? (
              <span
                style={{
                  viewTransitionName: photoOverlayName(
                    transition && (transition === "opening" ? "incoming" : "outgoing"),
                  ),
                }}
                className="bg-lightbox/75 text-lightbox-foreground absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium"
              >
                <Images className="h-4 w-4" aria-hidden="true" />
                Sve fotografije ({photos.length})
              </span>
            ) : (
              <span className="sr-only">Otvori sliku</span>
            )}
          </button>
        ) : null}
        <h1 className="font-display text-foreground text-2xl leading-tight font-bold text-balance wrap-anywhere sm:text-4xl">
          {project.name}
        </h1>
        {project.summary ? (
          <p className="text-foreground/85 mt-2 max-w-prose leading-relaxed wrap-anywhere">
            {project.summary}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ProjectStatusBadge status={project.status} />
          <ProjectDates project={project} />
        </div>
      </header>

      {funding ? <FundingSummary funding={funding} fundraising={project.fundraising} /> : null}
      {contributions.length > 0 ? <ContributionPanel methods={contributions} /> : null}

      {project.body ? (
        <Section title="O projektu">
          <Description html={project.body} />
        </Section>
      ) : null}

      {phases.length > 0 ? (
        <Section
          title="Dokle smo stigli"
          note={`Završeno ${phases.filter(({ status }) => status === "completed").length} od ${phases.length}`}
        >
          <ProjectPhases phases={phases} />
        </Section>
      ) : null}

      {news ? (
        <Section title="Novosti" action={newsAction}>
          {news}
        </Section>
      ) : null}

      {gallery.length > 0 ? (
        <Section title="Galerija">
          <ProjectGallery
            images={gallery}
            firstIndex={photos.length - gallery.length}
            onOpen={open}
          />
        </Section>
      ) : null}

      {lightbox}
    </article>
  );
}

function Section({
  title,
  note,
  action,
  children,
}: {
  title: string;
  note?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-display text-foreground text-xl font-semibold sm:text-2xl">{title}</h2>
        {note ? <p className="text-muted-foreground text-sm tabular-nums">{note}</p> : null}
        {action}
      </div>
      {children}
    </section>
  );
}

function Description({ html }: { html: string }) {
  const { opening, rest } = splitOpening(html);

  return (
    <>
      <RichText html={opening} />
      {rest ? (
        <ShowMore label="Pročitaj cijeli opis" variant="text">
          <RichText html={rest} className="mt-5" />
        </ShowMore>
      ) : null}
    </>
  );
}

function RichText({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(
        "prose prose-stone prose-headings:text-foreground prose-h2:mt-6 prose-h2:mb-2 prose-h2:text-lg prose-h3:mt-5 prose-h3:mb-2 prose-h3:text-base prose-a:text-primary prose-strong:text-foreground dark:prose-invert dark:prose-a:text-primary text-foreground/90 prose-a:underline-offset-4 max-w-prose min-w-0 leading-[1.8] wrap-anywhere",
        className,
      )}
      // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- sanitized on write
      dangerouslySetInnerHTML={{ __html: html }}
    />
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
    <p className="text-muted-foreground flex flex-wrap gap-x-4 text-sm">
      {parts.map((part) => (
        <span key={part}>{part}</span>
      ))}
    </p>
  ) : null;
}
