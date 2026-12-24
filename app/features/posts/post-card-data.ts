import type { PostTypeValue } from "#app/features/posts/post-type";

export type PostCardData = {
  slug: string;
  title: string;
  excerpt: string;
  type: PostTypeValue;
  publishedAt: Date | string;
  /** When an event takes place, which matters more than when it was announced. */
  event?: { day: string; passed: boolean } | null;
  pinned?: boolean;
  thumbnailId?: string | null;
  thumbnailIsPortrait?: boolean;
};
