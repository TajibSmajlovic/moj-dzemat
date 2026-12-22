import { href } from "react-router";

import type { ProjectFilter } from "#app/features/projects/project-status";

const FILTER_PARAM = "status";

/** Opens the amount form, on the project's own page or for the project it names on the list. */
export const AMOUNT_PARAM = "iznos";

export function projectsHref(filter: ProjectFilter = "svi"): string {
  const pathname = href("/projekti");

  return filter === "svi" ? pathname : `${pathname}?${FILTER_PARAM}=${filter}`;
}

export function projectFilterParam(url: URL): string | null {
  return url.searchParams.get(FILTER_PARAM);
}

export function projectHref(slug: string): string {
  return href("/projekti/:slug", { slug });
}

export function projectImageHref(id: string): string {
  return href("/slike/projekat/:id", { id });
}

type CardPhotos = {
  images: { id: string }[];
  /** Newest first. */
  posts: { images: { id: string }[] }[];
};

/** The cover of a project, or the newest photo from its news when it has none. */
export function projectCoverSrc({ images, posts }: CardPhotos): string | null {
  const [cover] = images;

  if (cover) return projectImageHref(cover.id);

  const newsPhoto = posts.find((post) => post.images.length > 0)?.images[0];

  return newsPhoto ? href("/slike/:id", { id: newsPhoto.id }) : null;
}

/** Every change to a project as a whole goes to the project list, from any page. */
export const PROJECT_LIST_ACTION = `${href("/admin/projekti")}?index`;

export function adminProjectHref(id: string): string {
  return href("/admin/projekti/:id", { id });
}

export function adminProjectPhasesHref(id: string): string {
  return href("/admin/projekti/:id/faze", { id });
}

export function adminProjectFundingHref(id: string): string {
  return href("/admin/projekti/:id/prikupljanje", { id });
}

export function adminProjectPostsHref(id: string): string {
  return href("/admin/projekti/:id/novosti", { id });
}

export function adminProjectPhotosHref(id: string): string {
  return href("/admin/projekti/:id/fotografije", { id });
}

export function adminProjectQrHref(id: string): string {
  return href("/admin/projekti/:id/qr", { id });
}

export function adminProjectPreviewHref(id: string): string {
  return href("/admin/projekti/:id/pregled", { id });
}

export function adminProjectAmountHref(id: string): string {
  return `${href("/admin/projekti")}?${new URLSearchParams({ [AMOUNT_PARAM]: id }).toString()}`;
}
