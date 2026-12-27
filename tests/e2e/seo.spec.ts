import { href } from "react-router";

import { expect, type Page } from "@playwright/test";

import { postHref } from "../../app/features/posts/post-routes";
import { dzemat, PRODUCT_NAME, SITE_DESCRIPTION, SITE_NAME } from "../../app/lib/branding";
import { DZEMAT_LOCATION } from "../../app/lib/maps";
import { SOCIAL_LINKS } from "../../app/lib/social-links";
import { POSTS_TITLES } from "./fixtures/seed-posts";
import { requiredEnvironment } from "./utils/environment";
import { test } from "./utils/test";

const APP_ORIGIN = requiredEnvironment("APP_URL");

type JsonLdObject = {
  "@type"?: string;
  "@id"?: string;
  "@graph"?: JsonLdObject[];
  address?: unknown;
  articleSection?: string;
  author?: unknown;
  dateModified?: string;
  datePublished?: string;
  description?: string;
  headline?: string;
  image?: unknown;
  inLanguage?: string;
  itemListElement?: unknown;
  location?: unknown;
  mainEntityOfPage?: unknown;
  name?: string;
  parentOrganization?: JsonLdObject;
  publisher?: unknown;
  sameAs?: string[];
  url?: string;
};

async function expectUniqueSharedMeta(page: Page) {
  await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
  await expect(page.locator('meta[property="og:description"]')).toHaveCount(1);
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
}

/** Parent organizations from the broadest to the direct parent, like the config lists them. */
function parentOrganizationChain(organization: JsonLdObject | undefined) {
  const chain: Pick<JsonLdObject, "@type" | "name" | "url">[] = [];

  for (let parent = organization?.parentOrganization; parent; parent = parent.parentOrganization) {
    chain.unshift({ "@type": parent["@type"], name: parent.name, url: parent.url });
  }

  return chain;
}

async function getJsonLdObjects(page: Page): Promise<JsonLdObject[]> {
  const scriptContents = await page.locator('script[type="application/ld+json"]').allTextContents();

  return scriptContents.map((content) => JSON.parse(content) as JsonLdObject);
}

function findJsonLdObject(objects: JsonLdObject[], type: string): JsonLdObject | undefined {
  return objects.find((object) => object["@type"] === type);
}

test.describe("seo", { tag: "@dzemat-config" }, () => {
  test("homepage exposes canonical metadata, social image and structured data", async ({
    page,
  }) => {
    // SEO assertions need the server document, not completion of embedded maps.
    await page.goto(href("/"), { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(SITE_NAME);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${APP_ORIGIN}/`);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      new RegExp(String.raw`^${APP_ORIGIN}/social-card-default\.jpg\?v=\d+$`),
    );
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute(
      "content",
      "1200",
    );
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute(
      "content",
      "630",
    );
    await expect(page.locator('meta[name="theme-color"][content="#1a4737"]')).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "max-image-preview:large",
    );

    // Each shared meta key must appear exactly once. Guards against the
    // class of regression where a route file emits an entry that
    // `buildSocialMeta` also produces (React Router doesn't dedupe).
    await expectUniqueSharedMeta(page);

    // eslint-disable-next-line unicorn/no-await-expression-member
    const parsed = (await getJsonLdObjects(page)).find((object) => Array.isArray(object["@graph"]));
    const graph = parsed?.["@graph"] ?? [];
    const organization = graph.find((entry) => entry["@type"] === "Organization");
    const mosque = graph.find((entry) => entry["@type"] === "Mosque");

    const address = DZEMAT_LOCATION
      ? {
          "@type": "PostalAddress",
          streetAddress: DZEMAT_LOCATION.address,
          addressCountry: "BA",
        }
      : undefined;

    expect(parsed).toBeTruthy();
    expect(graph.map((entry) => entry["@type"])).toEqual(["Organization", "Mosque"]);
    expect(organization).toMatchObject({
      "@id": `${APP_ORIGIN}/#organization`,
      name: SITE_NAME,
      url: APP_ORIGIN,
      description: SITE_DESCRIPTION,
      location: {
        "@id": `${APP_ORIGIN}/#place`,
      },
    });
    // A džemat without a map or social links must leave these keys out.
    expect(organization?.address).toEqual(address);
    expect(organization?.sameAs).toEqual(
      SOCIAL_LINKS.length > 0 ? SOCIAL_LINKS.map((link) => link.href) : undefined,
    );
    expect(parentOrganizationChain(organization)).toEqual(
      dzemat.organizations.map(({ name, url }) => ({ "@type": "Organization", name, url })),
    );
    expect(mosque).toMatchObject({
      "@id": `${APP_ORIGIN}/#place`,
      name: SITE_NAME,
      url: APP_ORIGIN,
      description: SITE_DESCRIPTION,
      publicAccess: true,
      parentOrganization: {
        "@id": `${APP_ORIGIN}/#organization`,
      },
    });
    expect(mosque?.address).toEqual(address);
  });

  test("filtered homepage canonicalizes back to the main listing", async ({ page }) => {
    await page.goto(`${href("/")}?vrsta=hutba`);

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex,follow,max-image-preview:large",
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${APP_ORIGIN}/`);
  });

  test("archive exposes canonical metadata without duplicate shared tags", async ({ page }) => {
    await page.goto(href("/objave"));

    await expect(page).toHaveTitle(`Objave džemata ${dzemat.name} — ${PRODUCT_NAME}`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${APP_ORIGIN}/objave`,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Objave/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "max-image-preview:large",
    );
    await expectUniqueSharedMeta(page);

    const jsonLdObjects = await getJsonLdObjects(page);

    expect(findJsonLdObject(jsonLdObjects, "BreadcrumbList")?.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Početna",
        item: `${APP_ORIGIN}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Objave",
        item: `${APP_ORIGIN}/objave`,
      },
    ]);
  });

  test.describe("server-rendered archive", () => {
    test.use({ javaScriptEnabled: false, serviceWorkers: "block" });

    test("load-more links and direct visits identify each unfiltered page", async ({ page }) => {
      const next = page.getByRole("link", { name: "Učitaj više" });
      const archive = href("/objave");

      const checkPage = async (path: string) => {
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
          "href",
          APP_ORIGIN + path,
        );
        await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
          "content",
          APP_ORIGIN + path,
        );
      };

      await page.goto(`${archive}?page=invalid`, { waitUntil: "domcontentloaded" });
      await checkPage(archive);
      await expect(next).toHaveAttribute("href", `${archive}?page=2`);
      await next.click();
      await checkPage(`${archive}?page=2`);
      await expect(next).toHaveAttribute("href", `${archive}?page=3`);
      await next.click();
      await checkPage(`${archive}?page=3`);
      await page.goto(`${archive}?utm_source=test&page=2`, { waitUntil: "domcontentloaded" });
      await checkPage(`${archive}?page=2`);
      await page.goto(`${archive}?page=999`, { waitUntil: "domcontentloaded" });
      await expect(next).toHaveCount(0);
      const last = new URL(page.url());

      expect(last.search).toMatch(/^\?page=\d+$/);
      expect(last.search).not.toBe("?page=999");
      await checkPage(last.pathname + last.search);
    });
  });

  test("contact previews only advertise directions when a map is available", async ({ page }) => {
    await page.goto(href("/kontakt"), { waitUntil: "domcontentloaded" });
    const description = page.locator('meta[name="description"]');

    if (DZEMAT_LOCATION) {
      await expect(page).toHaveTitle(/Kontakt i lokacija džamije/);
      expect(await description.getAttribute("content")).toContain(DZEMAT_LOCATION.address);
    } else {
      await expect(page).toHaveTitle(`Kontakt — ${SITE_NAME}`);
      await expect(description).not.toHaveAttribute("content", /upute za dolazak/);
    }
  });

  test("filtered archive is noindexed and canonicalizes to the archive", async ({ page }) => {
    await page.goto(`${href("/objave")}?vrsta=hutba`);

    await expect(page.getByRole("heading", { name: "Sve hutbe" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex,follow,max-image-preview:large",
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${APP_ORIGIN}/objave`,
    );
  });

  test("obituary previews describe the same post in search, sharing and Article markup", async ({
    page,
  }) => {
    await page.goto(postHref("e2e-objava-5"));
    const description = `Smrtovnica – ${POSTS_TITLES[4]} · Objavljeno 22. april 2026.`;

    for (const selector of [
      'meta[name="description"]',
      'meta[property="og:description"]',
      'meta[name="twitter:description"]',
    ]) {
      await expect(page.locator(selector)).toHaveAttribute("content", description);
    }

    expect(findJsonLdObject(await getJsonLdObjects(page), "Article")?.description).toBe(
      description,
    );
    await expect(page.getByText("Drugi paragraf.", { exact: false })).toBeVisible();
  });

  test("post detail shows the article and JSON-LD schema", async ({ page }) => {
    await page.goto(postHref("e2e-objava-1"));

    await expect(page.getByRole("heading", { name: POSTS_TITLES[0] })).toBeVisible();
    await expect(page.getByText("Drugi paragraf.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Uredi" })).toHaveCount(0);

    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      POSTS_TITLES[0],
    );
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
      "content",
      /Tijelo objave|Drugi paragraf/,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /\/(slike|social-card-default\.jpg)/,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "max-image-preview:large",
    );

    // Same duplicate-key guard as the homepage test — this is the page
    // that hit the dupe-meta bug (route file listed og:title/og:description
    // standalone alongside the buildSocialMeta spread).
    await expectUniqueSharedMeta(page);

    const jsonLdObjects = await getJsonLdObjects(page);
    const article = findJsonLdObject(jsonLdObjects, "Article");

    expect(article).toMatchObject({
      "@type": "Article",
      "@id": `${APP_ORIGIN}${postHref("e2e-objava-1")}#article`,
      url: `${APP_ORIGIN}${postHref("e2e-objava-1")}`,
      headline: POSTS_TITLES[0],
      description: expect.stringContaining("Drugi paragraf."),
      inLanguage: "bs-BA",
      articleSection: "Obavijest",
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": `${APP_ORIGIN}${postHref("e2e-objava-1")}`,
      },
      author: {
        "@type": "Organization",
        "@id": `${APP_ORIGIN}/#organization`,
        name: SITE_NAME,
        url: APP_ORIGIN,
      },
      publisher: {
        "@id": `${APP_ORIGIN}/#organization`,
      },
    });
    expect(findJsonLdObject(jsonLdObjects, "BreadcrumbList")?.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Početna",
        item: `${APP_ORIGIN}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Objave",
        item: `${APP_ORIGIN}/objave`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: POSTS_TITLES[0],
        item: `${APP_ORIGIN}${postHref("e2e-objava-1")}`,
      },
    ]);
  });

  test("an unknown address says so on the page and in the tab", async ({ page }) => {
    const response = await page.goto("/ne-postoji");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Stranica nije pronađena");
    await expect(page).toHaveTitle(`Stranica nije pronađena — ${SITE_NAME}`);
  });

  test("robots.txt and sitemap.xml respond correctly", async ({ request }) => {
    const robots = await request.get(href("/robots.txt"));

    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toContain("Sitemap:");

    const sitemap = await request.get(href("/sitemap.xml"));

    expect(sitemap.ok()).toBe(true);
    expect(await sitemap.text()).toContain(postHref("e2e-objava-1"));
  });
});
