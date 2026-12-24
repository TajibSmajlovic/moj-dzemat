import { href } from "react-router";

import type { PostTypeValue } from "#app/features/posts/post-type";

/** Query parameter that names a post type, on the archive and on the new-post page. */
export const POST_TYPE_PARAM = "vrsta";

export function adminPostsPageHref(page: number): string {
  const pathname = href("/admin/objave");

  return page <= 1 ? pathname : `${pathname}?page=${page}`;
}

/** Query parameter that preselects a project on the new-post page. */
export const POST_PROJECT_PARAM = "projekat";

/** Without a type the page asks what is being published. */
export function adminNewPostHref({
  type,
  projectId,
}: {
  type?: PostTypeValue;
  projectId?: string | null;
}): string {
  const params = new URLSearchParams({
    ...(type && { [POST_TYPE_PARAM]: type }),
    ...(projectId && { [POST_PROJECT_PARAM]: projectId }),
  });
  const pathname = href("/admin/objave/nova");

  return params.size > 0 ? `${pathname}?${params.toString()}` : pathname;
}

export function adminPostHref(id: string): string {
  return href("/admin/objave/:id", { id });
}

export function adminPostPreviewHref(id: string): string {
  return href("/admin/objave/:id/pregled", { id });
}

export function adminEventsHref(): string {
  return href("/admin/dogadjaji");
}

/** One event: whether it is public, when it takes place and who signed up. */
export function adminEventHref(id: string): string {
  return href("/admin/dogadjaji/:id", { id });
}

/** A poster with a code that opens the sign-up page of the event. */
export function adminEventQrHref(id: string): string {
  return href("/admin/dogadjaji/:id/qr", { id });
}

/** Where an editor works on the post: an event has a page of its own, the rest open their form. */
export function adminRecordHref({ id, type }: { id: string; type: PostTypeValue }): string {
  return type === "dogadjaj" ? adminEventHref(id) : adminPostHref(id);
}

export function postHref(slug: string): string {
  return href("/objave/:slug", { slug });
}

export function postNotificationResolverHref(id: string): string {
  return href("/objave/otvori/:id", { id });
}

/** Where visitors say they are coming to an event. */
export function signupHref(postId: string): string {
  return href("/dolazim/:postId", { postId });
}

/** Opens someone's sign-up in another browser. The token is a secret. */
export function signupLinkHref(token: string): string {
  return href("/dolazim/link/:token", { token });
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
