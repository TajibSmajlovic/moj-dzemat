import { eventsSummary, type PostEvent } from "#app/features/posts/post-event";
import { plainExcerpt } from "#app/features/posts/post-excerpt";
import { postHref, postImageHref, signupHref } from "#app/features/posts/post-routes";
import { formatPageTitle } from "#app/lib/branding";
import {
  buildPublicPageMeta,
  DEFAULT_SOCIAL_IMAGE,
  getDefaultSocialImageUrl,
  ROBOTS_NOINDEX,
} from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";

type SocialPost = {
  title: string;
  images: {
    id: string;
    altText: string | null;
    width: number | null;
    height: number | null;
  }[];
};

export function buildPostPageMeta({
  post,
  siteUrl,
}: {
  post: SocialPost & { slug: string; body: string; events: PostEvent[] };
  siteUrl: string;
}) {
  return buildPublicPageMeta({
    title: formatPageTitle(post.title),
    socialTitle: post.title,
    // People decide by the day and the place, so those come before the text.
    description: [eventSentence(post.events), plainExcerpt(post.body)].filter(Boolean).join(" "),
    canonical: absoluteUrl(siteUrl, postHref(post.slug)),
    ...socialImage(post, siteUrl),
    ogType: "article",
  });
}

/** A date without a time or a place already ends in a full stop. */
function eventSentence(events: PostEvent[]): string | null {
  const summary = eventsSummary(events);

  return summary && !summary.endsWith(".") ? `${summary}.` : summary;
}

/** Search engines skip the page, but the link is made for sharing, so it has a preview. */
export function buildSignupPageMeta({
  post,
  events,
  siteUrl,
}: {
  post: SocialPost & { id: string };
  events: PostEvent[];
  siteUrl: string;
}) {
  return buildPublicPageMeta({
    title: formatPageTitle(`Prijava: ${post.title}`),
    socialTitle: post.title,
    description: ["Prijavite dolazak.", eventsSummary(events)].filter(Boolean).join(" "),
    canonical: absoluteUrl(siteUrl, signupHref(post.id)),
    ...socialImage(post, siteUrl),
    robots: ROBOTS_NOINDEX,
  });
}

function socialImage({ title, images }: SocialPost, siteUrl: string) {
  const image = images.at(0);

  return image
    ? {
        imageUrl: absoluteUrl(siteUrl, postImageHref(image.id)),
        imageAlt: image.altText ?? title,
        imageWidth: image.width,
        imageHeight: image.height,
      }
    : { imageUrl: getDefaultSocialImageUrl(siteUrl), imageAlt: DEFAULT_SOCIAL_IMAGE.alt };
}
