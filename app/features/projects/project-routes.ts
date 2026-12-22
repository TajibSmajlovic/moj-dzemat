import { href } from "react-router";

import type { ProjectFilter } from "#app/features/projects/project-status";

const FILTER_PARAM = "status";

/** Opens the amount form for one project on the admin list. */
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
