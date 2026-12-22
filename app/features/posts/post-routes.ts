import { href } from "react-router";

import type { PostTypeValue } from "#app/features/posts/post-type";

/** Query parameter that names a post type, on the archive and on the new-post page. */
export const POST_TYPE_PARAM = "vrsta";

export function adminPostsPageHref(page: number): string {
  const pathname = href("/admin/objave");

  return page <= 1 ? pathname : `${pathname}?page=${page}`;
}

/** Without a type the page asks what is being published. */
export function adminNewPostHref(type?: PostTypeValue): string {
  const pathname = href("/admin/objave/nova");

  return type ? `${pathname}?${POST_TYPE_PARAM}=${type}` : pathname;
}

export function adminPostHref(id: string): string {
  return href("/admin/objave/:id", { id });
}

export function adminPostPreviewHref(id: string): string {
  return href("/admin/objave/:id/pregled", { id });
}

export function postHref(slug: string): string {
  return href("/objave/:slug", { slug });
}

export function postNotificationResolverHref(id: string): string {
  return href("/objave/otvori/:id", { id });
}

export function postEventFileHref(id: string): string {
  return href("/resources/dogadjaji/:id/termin.ics", { id });
}

export function postsArchiveHref({
  activeType = "all",
  page = 1,
}: {
  activeType?: string;
  page?: number;
} = {}): string {
  const params = new URLSearchParams();

  if (activeType !== "all") {
    params.set(POST_TYPE_PARAM, activeType);
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const query = params.toString();
  const pathname = href("/objave");

  return query ? `${pathname}?${query}` : pathname;
}

export function postImageHref(id: string): string {
  return href("/slike/:id", { id });
}
