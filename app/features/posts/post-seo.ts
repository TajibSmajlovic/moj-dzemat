import { eventLine, eventsSummary, type PostEvent } from "#app/features/posts/post-event";
import { plainExcerpt } from "#app/features/posts/post-excerpt";
import { formatImageAlt, type PostImage } from "#app/features/posts/post-media";
import { postHref, postImageHref, signupHref } from "#app/features/posts/post-routes";
import type { PostTypeValue } from "#app/features/posts/post-type";
import { formatPageTitle } from "#app/lib/branding";
import { formatDateLong } from "#app/lib/date";
import {
  buildPublicPageMeta,
  DEFAULT_SOCIAL_IMAGE,
  getDefaultSocialImageUrl,
  ROBOTS_NOINDEX,
} from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";

type SocialPost = {
  title: string;
  images: PostImage[];
};

export type PostMetadata = SocialPost & {
  slug: string;
  body: string;
  type: PostTypeValue;
  publishedAt: Date | string;
  events: PostEvent[];
};

export function postDescription({ title, body, type, publishedAt, events }: PostMetadata): string {
  // Obituaries open with the same verse. Only a recorded dženaza gives us a service date.
  if (type === "smrtovnica") {
    const heading = /^smrtovnica\b/i.test(title) ? title : `Smrtovnica – ${title}`;
    const funeral = events[0];

    return funeral
      ? `${heading} · Dženaza – ${eventLine(funeral)}`
      : `${heading} · Objavljeno ${formatDateLong(publishedAt)}`;
  }

  const excerpt = plainExcerpt(body);
  const event = eventSentence(events);

  if (event) return `${event} ${excerpt || title}`;

  // Short poster captions often say little by themselves. Keep the caption alongside the title.
  if (excerpt === title || excerpt.length < 40) {
    return [title, excerpt !== title && excerpt, `Objavljeno ${formatDateLong(publishedAt)}`]
      .filter(Boolean)
      .join(" · ");
  }

  return excerpt;
}

export function buildPostPageMeta({ post, siteUrl }: { post: PostMetadata; siteUrl: string }) {
  return buildPublicPageMeta({
    title: formatPageTitle(post.title),
    socialTitle: post.title,
    description: postDescription(post),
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
        imageAlt: formatImageAlt(image, title),
        imageWidth: image.width,
        imageHeight: image.height,
      }
    : { imageUrl: getDefaultSocialImageUrl(siteUrl), imageAlt: DEFAULT_SOCIAL_IMAGE.alt };
}
