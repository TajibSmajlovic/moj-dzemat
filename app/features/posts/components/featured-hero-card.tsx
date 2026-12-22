import { Star } from "lucide-react";
import { motion } from "motion/react";

import { PostTypeBadge } from "#app/features/posts/components/post-type-badge";
import type { PostCardData } from "#app/features/posts/post-card-data";
import { postHref } from "#app/features/posts/post-routes";
import { cn } from "#app/lib/cn";
import { formatDateLong, toIsoDate } from "#app/lib/date";
import {
  featuredHeroExcerptReveal,
  featuredHeroEyebrowReveal,
  featuredHeroMetaReveal,
  featuredHeroReveal,
  featuredHeroTitleReveal,
  useEntranceMotion,
} from "#app/lib/motion";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";
import { useSuppressPublicRouteMotion } from "#app/platform/view-transitions/public-view-transition-provider";

type FeaturedHeroCardPost = Pick<
  PostCardData,
  "slug" | "title" | "excerpt" | "type" | "publishedAt"
>;

type FeaturedHeroCardProps = {
  grouped?: boolean;
  post: FeaturedHeroCardPost;
};

export function FeaturedHeroCard({ post, grouped = false }: FeaturedHeroCardProps) {
  const targetUrl = postHref(post.slug);
  const suppressRouteMotion = useSuppressPublicRouteMotion();
  const entrance = useEntranceMotion(featuredHeroReveal, suppressRouteMotion);

  return (
    <motion.div {...entrance} className="relative h-full">
      <PublicTransitionLink
        to={targetUrl}
        prefetch="intent"
        state={{ fromList: true }}
        className="focus-visible:ring-ring block h-full rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-inset"
      >
        <div
          className={cn(
            "relative flex h-full flex-col px-5 pb-6 sm:px-8 sm:pb-8",
            grouped ? "min-h-39 pt-1.5 sm:pt-3" : "min-h-52 pt-14 sm:pt-16",
          )}
        >
          <div className="relative z-10 flex h-full flex-1 flex-col">
            {!grouped && (
              <motion.div
                {...featuredHeroEyebrowReveal}
                className="absolute -top-10 flex h-7 items-center gap-2 sm:-top-11"
              >
                <Star
                  className="fill-secondary text-secondary h-4 w-4 sm:h-5 sm:w-5"
                  aria-hidden="true"
                />
                <span className="text-primary-foreground dark:text-foreground text-xs font-semibold tracking-wider uppercase sm:text-sm">
                  Istaknuto
                </span>
              </motion.div>
            )}

            <motion.h2
              {...featuredHeroTitleReveal}
              className="font-display text-primary-foreground dark:text-foreground mb-2.5 text-2xl leading-tight font-bold text-balance wrap-anywhere sm:mb-3 sm:text-3xl"
            >
              {post.title}
            </motion.h2>

            <motion.p
              {...featuredHeroExcerptReveal}
              className="text-primary-foreground dark:text-foreground mb-4 line-clamp-3 max-w-2xl text-sm leading-relaxed text-pretty hyphens-auto sm:mb-5 sm:line-clamp-3 sm:text-base"
            >
              {post.excerpt}
            </motion.p>

            <motion.div
              {...featuredHeroMetaReveal}
              className="mt-auto flex flex-wrap items-center gap-2.5 sm:gap-4"
            >
              <PostTypeBadge
                type={post.type}
                variant="overlay"
                className="px-2.5 py-0.5 text-xs sm:px-3 sm:py-1 sm:text-sm"
              />
              <time
                dateTime={toIsoDate(post.publishedAt)}
                className="text-primary-foreground dark:text-foreground text-xs sm:text-sm"
              >
                {formatDateLong(post.publishedAt)}
              </time>
            </motion.div>
          </div>
        </div>
      </PublicTransitionLink>
    </motion.div>
  );
}
