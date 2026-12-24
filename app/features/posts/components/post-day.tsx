import type { PostCardData } from "#app/features/posts/post-card-data";
import { formatDateLong, formatYmdWithWeekday, toIsoDate } from "#app/lib/date";

/** The day a card shows: when an event takes place, or when anything else was published. */
export function PostDay({ post }: { post: Pick<PostCardData, "event" | "publishedAt"> }) {
  if (!post.event) {
    return <time dateTime={toIsoDate(post.publishedAt)}>{formatDateLong(post.publishedAt)}</time>;
  }

  const { day } = post.event;

  return (
    <time dateTime={day} className="inline-block first-letter:uppercase">
      {formatYmdWithWeekday(day)}
    </time>
  );
}
