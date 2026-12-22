import { href } from "react-router";

export function guideHref(slug: string): string {
  return href("/vodic/:slug", { slug });
}

export function adminGuideHref(id: string): string {
  return href("/admin/vodic/:id", { id });
}

export function adminGuidePreviewHref(id: string): string {
  return href("/admin/vodic/:id/pregled", { id });
}

const TOPIC_PARAM = "tema";

/** A guide about anything else starts from an empty form. */
export const OTHER_TOPIC = "druga";

export function newGuideHref(topic: string): string {
  return `${href("/admin/vodic/novi")}?${new URLSearchParams({ [TOPIC_PARAM]: topic }).toString()}`;
}

export function guideTopicParam(url: URL): string | null {
  return url.searchParams.get(TOPIC_PARAM);
}
