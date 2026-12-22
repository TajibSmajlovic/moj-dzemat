import { href } from "react-router";

import { COMMUNITY_INFO_ID } from "#app/features/contact/contact.server";
import { guideHref } from "#app/features/guides/guide-routes";
import { getPublicGuides } from "#app/features/guides/guides.server";
import { postHref, postImageHref } from "#app/features/posts/post-routes";
import { projectHref, projectImageHref, projectsHref } from "#app/features/projects/project-routes";
import { getPublicProjectSitemap } from "#app/features/projects/public-projects.server";
import { qaListHref, qaQuestionHref } from "#app/features/qa/qa-routes";
import { getPublicAnsweredQuestionSitemap } from "#app/features/qa/qa.server";
import { MINUTE_SECONDS } from "#app/lib/time";
import { absoluteUrl } from "#app/lib/url";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";

const MAX_ENTRIES = 10_000;
const SITEMAP_CACHE_SECONDS = 10 * MINUTE_SECONDS;
const STATIC_ENTRY_COUNT = 5;
// Keep answered Q&A pages from being crowded out by a large post archive.
const RESERVED_QA_DYNAMIC_ENTRIES = 1000;

/**
   Dynamic sitemap. Small enough to fit in a single file so we don't
   bother with a sitemap index. Home, post archive, guide, contact, and
   projects come first, then the guides, posts by `updatedAt`, and visible answered
   questions by `answeredAt`. Public post images are attached with the Google image
   sitemap extension.
 */
export async function loader() {
  const siteUrl = env().APP_URL;
  const dynamicEntryLimit = Math.max(MAX_ENTRIES - STATIC_ENTRY_COUNT, 0);
  const questionEntryLimit = Math.min(RESERVED_QA_DYNAMIC_ENTRIES, dynamicEntryLimit);
  const qaSitemap = await getPublicAnsweredQuestionSitemap({ take: questionEntryLimit });
  const [projects, guides] = await Promise.all([getPublicProjectSitemap(), getPublicGuides()]);
  const postEntryLimit = Math.max(
    dynamicEntryLimit - qaSitemap.questions.length - projects.length - guides.length,
    0,
  );

  const [posts, communityInfo, contacts] = await Promise.all([
    prisma.post.findMany({
      where: { status: "published" },
      orderBy: { updatedAt: "desc" },
      take: postEntryLimit,
      select: {
        slug: true,
        updatedAt: true,
        images: { orderBy: { position: "asc" }, select: { id: true } },
      },
    }),
    prisma.communityInfo.findUnique({
      where: { id: COMMUNITY_INFO_ID },
      select: { updatedAt: true },
    }),
    prisma.contact.aggregate({ where: { onContactPage: true }, _max: { updatedAt: true } }),
  ]);
  const contactPageUpdatedAt = newestDate(communityInfo?.updatedAt, contacts._max.updatedAt);
  const postsLastmod = posts[0]?.updatedAt.toISOString();
  const guidePageUpdatedAt = newestDate(
    qaSitemap.lastAnsweredAt,
    ...guides.map(({ updatedAt }) => updatedAt),
  );
  const homepageLastmod = newestDate(
    posts[0]?.updatedAt,
    projects[0]?.updatedAt,
    guidePageUpdatedAt,
    contactPageUpdatedAt,
  )?.toISOString();
  const kontaktLastmod = contactPageUpdatedAt?.toISOString();

  const urls = [
    { loc: absoluteUrl(siteUrl, href("/")), lastmod: homepageLastmod },
    { loc: absoluteUrl(siteUrl, href("/objave")), lastmod: postsLastmod },
    { loc: absoluteUrl(siteUrl, qaListHref()), lastmod: guidePageUpdatedAt?.toISOString() },
    { loc: absoluteUrl(siteUrl, href("/kontakt")), lastmod: kontaktLastmod },
    // The list has nothing to index before the first project.
    ...(projects[0]
      ? [
          {
            loc: absoluteUrl(siteUrl, projectsHref()),
            lastmod: projects[0].updatedAt.toISOString(),
          },
        ]
      : []),
    ...projects.map((project) => ({
      loc: absoluteUrl(siteUrl, projectHref(project.slug)),
      lastmod: project.updatedAt.toISOString(),
      images: project.images.map((image) => ({
        loc: absoluteUrl(siteUrl, projectImageHref(image.id)),
      })),
    })),
    ...guides.map((guide) => ({
      loc: absoluteUrl(siteUrl, guideHref(guide.slug)),
      lastmod: guide.updatedAt.toISOString(),
    })),
    ...posts.map((post) => ({
      loc: absoluteUrl(siteUrl, postHref(post.slug)),
      lastmod: post.updatedAt.toISOString(),
      images: post.images.map((image) => ({
        loc: absoluteUrl(siteUrl, postImageHref(image.id)),
      })),
    })),
    ...qaSitemap.questions.map((question) => ({
      loc: absoluteUrl(siteUrl, qaQuestionHref(question.id)),
      lastmod: question.answeredAt.toISOString(),
    })),
  ];

  const body = buildSitemapXml(urls);

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": `public, max-age=${SITEMAP_CACHE_SECONDS}`,
    },
  });
}

type SitemapEntry = {
  loc: string;
  lastmod?: string;
  images?: { loc: string }[];
};

export function buildSitemapXml(entries: SitemapEntry[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.map((element) => formatSitemapEntry(element)).join("\n")}
</urlset>`;
}

function formatSitemapEntry(entry: SitemapEntry): string {
  const imageTags = entry.images?.map((element) => formatSitemapImage(element)).join("") ?? "";

  return `  <url><loc>${escapeXml(entry.loc)}</loc>${
    entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ""
  }${imageTags}</url>`;
}

function formatSitemapImage(image: { loc: string }): string {
  return `<image:image><image:loc>${escapeXml(image.loc)}</image:loc></image:image>`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function newestDate(...dates: (Date | null | undefined)[]): Date | undefined {
  let newest: Date | undefined;

  for (const date of dates) {
    if (date instanceof Date && (!newest || date > newest)) {
      newest = date;
    }
  }

  return newest;
}
