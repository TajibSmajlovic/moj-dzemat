import type { PostCardData } from "#app/features/posts/post-card-data";
import { postHref, postImageHref } from "#app/features/posts/post-routes";
import { POST_TYPE_ICON, POST_TYPE_LABEL } from "#app/features/posts/post-type";
import { formatDateLong, toIsoDate } from "#app/lib/date";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

export type PostRowData = Pick<
  PostCardData,
  "slug" | "title" | "type" | "publishedAt" | "thumbnailId"
>;

/** A post as one low row, for a short list inside another page. */
export function PostRow({ post }: { post: PostRowData }) {
  const Icon = POST_TYPE_ICON[post.type];

  return (
    <article className="group hover:bg-accent/40 relative flex items-center gap-4 p-3 transition-colors sm:p-4">
      {post.thumbnailId ? (
        <img
          src={postImageHref(post.thumbnailId)}
          alt=""
          loading="lazy"
          decoding="async"
          className="bg-muted size-19 shrink-0 rounded-xl object-cover"
        />
      ) : (
        <span className="bg-primary/10 text-primary flex size-19 shrink-0 items-center justify-center rounded-xl">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-muted-foreground text-sm">
          {POST_TYPE_LABEL[post.type]} ·{" "}
          <time dateTime={toIsoDate(post.publishedAt)}>{formatDateLong(post.publishedAt)}</time>
        </p>
        <h3 className="font-display group-hover:text-primary text-foreground mt-0.5 leading-snug font-semibold text-pretty wrap-anywhere transition-colors">
          <PublicTransitionLink
            id={`post-card-${post.slug}`}
            to={postHref(post.slug)}
            prefetch="intent"
            state={{ fromList: true }}
            className="focus-visible:after:ring-ring after:absolute after:inset-0 focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset"
          >
            {post.title}
          </PublicTransitionLink>
        </h3>
      </div>
    </article>
  );
}
