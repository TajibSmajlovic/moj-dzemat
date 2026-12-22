import { projectHref, projectImageHref } from "#app/features/projects/project-routes";
import { formatPageTitle } from "#app/lib/branding";
import { buildPublicPageMeta, DEFAULT_SOCIAL_IMAGE, getDefaultSocialImageUrl } from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";

type ProjectPageMeta = {
  slug: string;
  name: string;
  summary: string;
  cover: { id: string; altText: string | null; width: number; height: number } | null;
};

export function buildProjectPageMeta(project: ProjectPageMeta, siteUrl: string) {
  const { cover } = project;

  return buildPublicPageMeta({
    title: formatPageTitle(project.name),
    socialTitle: project.name,
    description: project.summary,
    canonical: absoluteUrl(siteUrl, projectHref(project.slug)),
    imageUrl: cover
      ? absoluteUrl(siteUrl, projectImageHref(cover.id))
      : getDefaultSocialImageUrl(siteUrl),
    imageAlt: cover ? (cover.altText ?? project.name) : DEFAULT_SOCIAL_IMAGE.alt,
    imageWidth: cover?.width,
    imageHeight: cover?.height,
  });
}
