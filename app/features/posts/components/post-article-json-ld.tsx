import { JsonLdScript } from "#app/components/seo/json-ld-script";
import { postHref, postImageHref } from "#app/features/posts/post-routes";
import { postDescription, type PostMetadata } from "#app/features/posts/post-seo";
import { POST_TYPE_LABEL } from "#app/features/posts/post-type";
import { SITE_NAME } from "#app/lib/branding";
import { toIsoDate } from "#app/lib/date";
import { absoluteUrl } from "#app/lib/url";

type PostArticleJsonLdProps = {
  post: PostMetadata & { updatedAt: Date | string };
  siteUrl?: string;
};

export function PostArticleJsonLd({ post, siteUrl }: PostArticleJsonLdProps) {
  if (!siteUrl) return null;

  const canonical = absoluteUrl(siteUrl, postHref(post.slug));
  const organizationId = `${siteUrl}/#organization`;
  const imageObjects = post.images.map((image) => ({
    "@type": "ImageObject",
    url: absoluteUrl(siteUrl, postImageHref(image.id)),
    width: image.width ?? undefined,
    height: image.height ?? undefined,
    caption: image.altText ?? undefined,
  }));

  return (
    <JsonLdScript
      value={{
        "@context": "https://schema.org",
        "@type": "Article",
        "@id": `${canonical}#article`,
        url: canonical,
        headline: post.title,
        description: postDescription(post),
        datePublished: toIsoDate(post.publishedAt),
        dateModified: toIsoDate(post.updatedAt),
        inLanguage: "bs-BA",
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": canonical,
        },
        articleSection: POST_TYPE_LABEL[post.type],
        image: imageObjects.length > 0 ? imageObjects : undefined,
        author: {
          "@type": "Organization",
          "@id": organizationId,
          name: SITE_NAME,
          url: siteUrl,
        },
        publisher: {
          "@id": organizationId,
        },
      }}
    />
  );
}
