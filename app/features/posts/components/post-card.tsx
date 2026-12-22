import { ViewTransition, type ComponentProps } from "react";
import { NavigationType, useNavigationType } from "react-router";

import { Pin } from "lucide-react";
import { motion } from "motion/react";

import { FacebookIcon } from "#app/components/icons/facebook-icon";
import { PostTypeBadge } from "#app/features/posts/components/post-type-badge";
import type { PostCardData } from "#app/features/posts/post-card-data";
import { postHref, postImageHref } from "#app/features/posts/post-routes";
import { cn } from "#app/lib/cn";
import { formatDateLong, toIsoDate } from "#app/lib/date";
import { cardReveal, useEntranceMotion } from "#app/lib/motion";
import { shareOnFacebook } from "#app/lib/share";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";
import { useSuppressPublicRouteMotion } from "#app/platform/view-transitions/public-view-transition-provider";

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

  return (
    <motion.article
      {...entrance}
      className={cn(
        "group border-border bg-card relative flex h-full min-w-0 flex-col overflow-visible rounded-xl border shadow-sm",
        "transition-shadow duration-200 ease-out hover:shadow-md hover:will-change-transform",
        "motion-reduce:transition-none",
      )}
    >
      {post.pinned && <PinnedBadge />}

      {thumbnail ? (
        <CardPhoto post={post} src={thumbnail} priority={priority} />
      ) : (
        // A photo clips the badge to the card's corner. Without one, the badge follows it itself.
        <TypeBadge type={post.type} className="rounded-tr-[calc(var(--radius-xl)-1px)]" />
      )}

      {/* Without a photo, the text starts below the badges. */}
      <div className={cn("flex flex-1 flex-col p-4 sm:p-5", !thumbnail && "pt-9 sm:pt-10")}>
        <h3 className="font-display group-hover:text-primary text-foreground mb-1.5 line-clamp-2 text-base font-semibold text-balance wrap-break-word transition-colors sm:mb-2 sm:text-lg">
          <PublicTransitionLink
            id={`post-card-${post.slug}`}
            to={href}
            prefetch="intent"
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

        <div className="mt-auto flex flex-wrap items-center justify-between pt-1.5 sm:pt-2">
          <time
            dateTime={toIsoDate(post.publishedAt)}
            className="text-muted-foreground text-xs sm:text-sm"
          >
            {formatDateLong(post.publishedAt)}
          </time>
          <div className="ml-auto flex items-center">
            <button
              type="button"
              onClick={() => shareOnFacebook(href)}
              aria-label="Podijeli na Facebooku"
              className="text-muted-foreground hover:text-primary relative z-20 flex h-11 w-11 items-center justify-center transition-colors"
            >
              <FacebookIcon className="h-4 w-4" />
            </button>
            <span className="text-primary group-hover:text-primary/80 text-xs font-medium transition-colors sm:hidden">
              Više →
            </span>
            <span className="text-primary group-hover:text-primary/80 hidden text-sm font-medium transition-colors sm:inline">
              Pročitaj više →
            </span>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

function CardPhoto({ post, src, priority }: PostCardProps & { src: string }) {
  // Landscape posters lose only their margin to the crop. A portrait one would lose the name.
  const showWholePoster = post.type === "smrtovnica" && post.thumbnailIsPortrait;

  return (
    <div className="relative isolate aspect-video w-full overflow-hidden rounded-t-[calc(var(--radius-xl)-1px)]">
      <ViewTransition
        name={post.type === "smrtovnica" ? "auto" : `post-photo-${post.thumbnailId}`}
        default="none"
        share={post.type === "smrtovnica" ? "none" : "post-photo"}
      >
        <img
          src={src}
          alt=""
          width={756}
          height={425}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : undefined}
          className={
            showWholePoster
              ? "bg-muted/50 h-full w-full rounded-t-[calc(var(--radius-xl)-1px)] object-contain"
              : "h-full w-full rounded-t-[calc(var(--radius-xl)-1px)] object-cover transition-transform duration-500 ease-out group-hover:will-change-transform motion-reduce:transition-none sm:group-hover:scale-[1.012] motion-reduce:sm:group-hover:scale-100"
          }
        />
      </ViewTransition>
      <TypeBadge type={post.type} variant="overlay" />
    </div>
  );
}

/** Fills the top right corner of every card, opposite `PinnedBadge`. */
function TypeBadge({ className, ...badge }: ComponentProps<typeof PostTypeBadge>) {
  return (
    <div className="post-card-transition-decoration pointer-events-none absolute top-0 right-0 z-20 flex transition-opacity duration-100 ease-out motion-reduce:transition-none">
      <PostTypeBadge
        {...badge}
        className={cn(
          "rounded-none rounded-bl-xl px-3 py-1 text-xs sm:px-3.5 sm:text-sm",
          className,
        )}
      />
    </div>
  );
}

function PinnedBadge() {
  return (
    <div className="post-card-transition-decoration bg-secondary text-secondary-foreground pointer-events-none absolute -top-2 -left-2 z-20 flex items-center gap-1 rounded-full px-2 py-0.5 shadow-md transition-opacity duration-100 ease-out motion-reduce:transition-none sm:px-2.5 sm:py-1">
      <Pin className="h-3 w-3 fill-current sm:h-3.5 sm:w-3.5" aria-hidden="true" />
      <span className="text-[11px] font-semibold tracking-wide uppercase sm:text-xs">Na vrhu</span>
    </div>
  );
}
