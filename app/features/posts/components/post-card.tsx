import { NavigationType, useNavigationType } from "react-router";

import { Pin } from "lucide-react";
import { motion } from "motion/react";

import { PostDay } from "#app/features/posts/components/post-day";
import { PostTypeBadge } from "#app/features/posts/components/post-type-badge";
import type { PostCardData } from "#app/features/posts/post-card-data";
import { postHref, postImageHref } from "#app/features/posts/post-routes";
import { cn } from "#app/lib/cn";
import { cardReveal, useEntranceMotion } from "#app/lib/motion";
import { MovingPhoto } from "#app/platform/view-transitions/moving-photo";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";
import {
  usePublicTransitionOf,
  useSuppressPublicRouteMotion,
} from "#app/platform/view-transitions/public-view-transition-provider";
import { photoOverlayName } from "#app/platform/view-transitions/view-transition-model";

type PostCardProps = {
  post: PostCardData;
  /** Mark as the LCP image candidate — uses eager loading + fetchpriority high */
  priority?: boolean;
};

export function PostCard({ post, priority }: PostCardProps) {
  const thumbnail = post.thumbnailId ? postImageHref(post.thumbnailId) : null;
  const href = postHref(post.slug);
  const navigationType = useNavigationType();
  const suppressRouteMotion = useSuppressPublicRouteMotion();
  const skipEntrance = navigationType === NavigationType.Pop || suppressRouteMotion;
  const entrance = useEntranceMotion(cardReveal, skipEntrance);
  // Landscape posters lose only their margin to the crop. A portrait one would lose the name.
  const showWholePoster = post.type === "smrtovnica" && Boolean(post.thumbnailIsPortrait);
  const articleTransition = usePublicTransitionOf(href);
  // A narrow whole poster would visibly stretch on its way to the article.
  const photoTransition = thumbnail && !showWholePoster ? articleTransition : null;

  return (
    <motion.article
      {...entrance}
      className={cn(
        "group border-border bg-card relative flex h-full min-w-0 flex-col overflow-visible rounded-xl border shadow-sm",
        "transition-shadow duration-200 ease-out hover:shadow-md hover:will-change-transform",
        "motion-reduce:transition-none",
      )}
    >
      <CardBadges post={post} photoTransition={photoTransition} />

      {thumbnail && (
        <CardPhoto
          src={thumbnail}
          whole={showWholePoster}
          moves={photoTransition !== null}
          priority={priority}
        />
      )}

      {/* Without a photo, the text starts below the badges. */}
      <div className={cn("flex flex-1 flex-col p-4 sm:p-5", !thumbnail && "pt-9 sm:pt-10")}>
        <h3 className="font-display group-hover:text-primary text-foreground mb-1.5 line-clamp-2 text-base font-semibold text-balance wrap-break-word transition-colors sm:mb-2 sm:text-lg">
          <PublicTransitionLink
            id={`post-card-${post.slug}`}
            to={href}
            prefetch="viewport"
            state={{ fromList: true }}
            className="focus-visible:after:ring-ring after:absolute after:inset-0 after:z-10 after:rounded-xl focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:after:ring-2 focus-visible:after:ring-offset-2"
          >
            {post.title}
          </PublicTransitionLink>
        </h3>

        <p
          className={`text-muted-foreground mb-3 text-sm leading-relaxed wrap-break-word hyphens-auto sm:mb-4 ${
            thumbnail ? "line-clamp-2" : "line-clamp-5 sm:line-clamp-6"
          }`}
        >
          {post.excerpt}
        </p>

        <div className="mt-auto flex items-end justify-between gap-3 pt-1.5 sm:pt-2">
          <p
            className={cn(
              "text-xs sm:text-sm",
              post.event && !post.event.passed
                ? "text-foreground font-medium"
                : "text-muted-foreground",
            )}
          >
            <PostDay post={post} />
          </p>
          <span className="text-primary group-hover:text-primary/80 shrink-0 text-xs font-medium transition-colors sm:text-sm">
            Više →
          </span>
        </div>
      </div>
    </motion.article>
  );
}

/** A layer over the whole card, so the badges stay above a moving photo. */
function CardBadges({
  post,
  photoTransition,
}: {
  post: PostCardData;
  photoTransition: ReturnType<typeof usePublicTransitionOf>;
}) {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-20"
      style={{
        viewTransitionName: photoOverlayName(
          photoTransition && (photoTransition === "opening" ? "outgoing" : "incoming"),
        ),
      }}
    >
      {post.pinned && (
        <div className="bg-secondary text-secondary-foreground absolute -top-2 -left-2 flex items-center gap-1 rounded-full px-2 py-0.5 shadow-md sm:px-2.5 sm:py-1">
          <Pin className="h-3 w-3 fill-current sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          <span className="text-[11px] font-semibold tracking-wide uppercase sm:text-xs">
            Na vrhu
          </span>
        </div>
      )}
      <div className="flex h-full items-start justify-end gap-1 overflow-hidden rounded-[calc(var(--radius-xl)-1px)]">
        {post.event?.passed ? (
          <span
            className={cn(
              "bg-muted text-muted-foreground px-3 py-1 text-xs font-medium sm:px-3.5 sm:text-sm",
              // "Na vrhu" already covers the corner.
              post.pinned ? "rounded-b-xl" : "mr-auto rounded-br-xl",
            )}
          >
            Završeno
          </span>
        ) : null}
        <PostTypeBadge
          type={post.type}
          variant={post.thumbnailId ? "overlay" : "default"}
          className="rounded-none rounded-bl-xl px-3 py-1 text-xs sm:px-3.5 sm:text-sm"
        />
      </div>
    </div>
  );
}

type CardPhotoProps = Pick<PostCardProps, "priority"> & {
  src: string;
  /** Shown uncropped, with room left at the sides. */
  whole: boolean;
  moves: boolean;
};

function CardPhoto({ src, whole, moves, priority }: CardPhotoProps) {
  return (
    <div
      className={cn(
        "relative isolate aspect-video w-full overflow-hidden rounded-t-[calc(var(--radius-xl)-1px)]",
        whole && "bg-muted/50",
      )}
    >
      <MovingPhoto src={src} moves={moves}>
        <img
          src={src}
          alt=""
          width={756}
          height={425}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : undefined}
          className={
            whole
              ? "mx-auto h-full w-auto"
              : "h-full w-full rounded-t-[calc(var(--radius-xl)-1px)] object-cover transition-transform duration-500 ease-out group-hover:will-change-transform motion-reduce:transition-none sm:group-hover:scale-[1.012] motion-reduce:sm:group-hover:scale-100"
          }
        />
      </MovingPhoto>
    </div>
  );
}
