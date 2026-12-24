import { expect, type Page } from "@playwright/test";
import sharp from "sharp";

import {
  PWA_CACHE_PREFIX,
  PWA_DATABASE_NAME,
  PWA_ICON_PATHS,
  PWA_OFFLINE_SHELL_PATH,
  PWA_POST_SNAPSHOT_LIMIT,
  PWA_POST_SNAPSHOT_STORE,
  PWA_SCOPE,
  PWA_SERVICE_WORKER_PATH,
} from "#app/features/pwa/pwa-config";

import { test } from "../utils/test";
import {
  PWA_TEST_ACCOUNT,
  PWA_TEST_APPEAL,
  PWA_TEST_EVENT,
  PWA_TEST_POSTS,
  PWA_TEST_PROJECT,
  type PwaTestPost,
} from "./fixtures";

test.beforeEach(async ({ context }, testInfo) => {
  // Every Playwright test represents an isolated browser, but the production
  // server otherwise sees all of them as the same loopback client. Give each
  // test attempt its own limiter key so rate limiting stays enabled without a
  // high-navigation test exhausting the next simulated visitor's allowance.
  await context.setExtraHTTPHeaders({
    "x-forwarded-for": `pwa-test-${testInfo.testId}-retry-${String(testInfo.retry)}`,
  });
});

test.describe("production PWA", () => {
  test("serves an installable manifest and every referenced icon", async ({ request }) => {
    const response = await request.get("/manifest.webmanifest");

    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain("application/manifest+json");
    expect(response.headers()["cache-control"]).toBe("public, max-age=0, must-revalidate");

    const manifest = (await response.json()) as ManifestResponse;

    expect(manifest.id).toBe(PWA_SCOPE);
    expect(manifest.scope).toBe(PWA_SCOPE);
    expect(manifest.start_url).toBe(PWA_SCOPE);
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.map((icon) => icon.src)).toEqual(
      expect.arrayContaining(Object.values(PWA_ICON_PATHS)),
    );

    for (const icon of manifest.icons) {
      const iconResponse = await request.get(icon.src);
      const iconBody = await iconResponse.body();

      expect(iconResponse.ok(), icon.src).toBe(true);
      expect(iconResponse.headers()["content-type"], icon.src).toContain("image/png");
      expect(iconBody.byteLength, icon.src).toBeGreaterThan(0);
    }
  });

  test("serves each iPhone a launch image of exactly its screen size", async ({ request }) => {
    const home = await request.get("/");
    const page = await home.text();
    const links = page.match(/<link rel="apple-touch-startup-image"[^>]*>/g) ?? [];

    expect(links).not.toHaveLength(0);

    for (const link of links) {
      const [width = 0, height = 0, ratio = 0] = (
        link.match(/(?<=(?:width|height|ratio): )\d+/g) ?? []
      ).map(Number);
      const response = await request.get(/href="([^"]+)"/.exec(link)?.[1] ?? "");
      const image = sharp(await response.body());

      expect(await image.metadata(), link).toMatchObject({
        format: "png",
        width: width * ratio,
        height: height * ratio,
      });
    }
  });

  test("registers the stable worker with root scope and revalidation headers", async ({
    page,
    request,
  }) => {
    const workerResponse = await request.get(PWA_SERVICE_WORKER_PATH);

    expect(workerResponse.ok()).toBe(true);
    expect(workerResponse.headers()["content-type"]).toContain("javascript");
    expect(workerResponse.headers()["cache-control"]).toBe("no-cache, must-revalidate");

    await page.goto("/");
    const scope = await waitForAppPwaControl(page);

    expect(new URL(scope).pathname).toBe(PWA_SCOPE);
    const capabilities = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const channel = new MessageChannel();
      const reply = new Promise<unknown>((resolve) => {
        channel.port1.addEventListener(
          "message",
          (event: MessageEvent<unknown>) => resolve(event.data),
          { once: true },
        );
        channel.port1.start();
      });

      registration.active?.postMessage({ type: "WEB_PUSH_CAPABILITIES", version: 1 }, [
        channel.port2,
      ]);

      return reply;
    });

    expect(capabilities).toEqual({ supported: true, version: 1, categories: true });
  });

  test("captures a post after a direct document navigation", async ({ page }) => {
    const post = PWA_TEST_POSTS[0];

    await page.goto(postPath(post));
    await expect(page.getByRole("heading", { level: 1, name: post.title })).toBeVisible();
    await expectSnapshotIds(page, [post.id]);
  });

  test("captures a post after normal React Router client navigation", async ({ page }) => {
    const post = pwaTestPost(1);

    await page.goto("/objave");
    await page.getByRole("link", { name: new RegExp(post.title) }).click();

    await expect(page).toHaveURL(new RegExp(`${postPath(post)}$`));
    await expectSnapshotIds(page, [post.id]);
  });

  test("retains 20 snapshots and evicts the first least-recently-viewed post", async ({ page }) => {
    const visitedPosts = PWA_TEST_POSTS.slice(0, PWA_POST_SNAPSHOT_LIMIT + 1);

    for (const post of visitedPosts) {
      await page.goto(postPath(post));
      await expectSnapshotIds(page, [post.id]);
    }

    const snapshots = await readSnapshots(page);
    const snapshotIds = snapshots.map((snapshot) => snapshot.id);

    expect(snapshots).toHaveLength(PWA_POST_SNAPSHOT_LIMIT);
    expect(snapshotIds).not.toContain(visitedPosts[0]?.id);
    expect(snapshotIds).toEqual(
      expect.arrayContaining(visitedPosts.slice(1).map((post) => post.id)),
    );
  });

  test("renders saved and unsaved offline routes and clears snapshots without clearing the shell", async ({
    context,
    page,
  }) => {
    const savedPost = pwaTestPost(PWA_TEST_EVENT.postIndex);

    await page.goto("/");
    await registerPwaWorkerDirectly(page);
    await page.goto(postPath(savedPost));
    await expectSnapshotIds(page, [savedPost.id]);
    await page.goto("/");

    await context.setOffline(true);

    try {
      await page.goto(postPath(savedPost));
      await expect(page.getByText("Sačuvana verzija")).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: savedPost.title })).toBeVisible();
      await expect(page.getByRole("list", { name: "Termini" })).toHaveText(
        PWA_TEST_EVENT.offlineText,
      );
      await expect(page.getByText(/Objavljeno 20\. jul 2026\. u \d{2}:\d{2}/)).toBeVisible();
      await expect(page.getByText("M07")).toHaveCount(0);

      await page.goto("/kontakt");
      await expect(
        page.getByText("Tražena stranica nije sačuvana za čitanje bez interneta."),
      ).toBeVisible();

      await page.goto("/");
      await page.getByRole("button", { name: "Obriši sve" }).click();
      await page.getByRole("button", { name: "Potvrdi brisanje" }).click();
      await expect(page.getByText("Još nema sačuvanih objava.")).toBeVisible();
      await expect.poll(() => readSnapshots(page)).toEqual([]);

      const cacheUrls = await readPwaCacheUrls(page);

      expect(cacheUrls).toEqual([new URL(PWA_OFFLINE_SHELL_PATH, page.url()).href]);
    } finally {
      await context.setOffline(false);
    }
  });

  test("keeps payment details of a project out of browser storage", async ({ page }) => {
    await page.goto(`/projekti/${PWA_TEST_PROJECT.slug}`);
    await expect(page.getByText("1290 0794 0102 8494")).toBeVisible();
    await waitForAppPwaControl(page);
    await page.reload();
    await expect(page.getByText("1290 0794 0102 8494")).toBeVisible();

    await page.goto(`/objave/${PWA_TEST_APPEAL.slug}`);
    await expect(page.getByText("1290 0794 0102 8494")).toBeVisible();
    await expectSnapshotIds(page, [PWA_TEST_APPEAL.id]);

    const stored = await readStoredText(page);

    expect(stored).toContain("Pomozimo projekat.");
    expect(stored).not.toContain(PWA_TEST_ACCOUNT);
    expect(stored).not.toContain("1290 0794 0102 8494");
    expect(await readPwaCacheUrls(page)).toEqual([
      new URL(PWA_OFFLINE_SHELL_PATH, page.url()).href,
    ]);
  });

  test("stores no route, data, resource, admin, auth, form, Q&A, or announcement responses", async ({
    page,
  }) => {
    await page.goto("/");
    await registerPwaWorkerDirectly(page);

    for (const pathname of [
      "/admin",
      "/admin/obavijesna-traka",
      "/prijava",
      "/zaboravljena-lozinka",
      "/kontakt",
      "/vodic",
    ]) {
      await page.goto(pathname);
    }

    await page.evaluate(async () => {
      await Promise.allSettled([
        fetch("/objave.data"),
        fetch("/resources/readiness"),
        fetch("/manifest.webmanifest"),
      ]);
    });

    expect(await readPwaCacheUrls(page)).toEqual([
      new URL(PWA_OFFLINE_SHELL_PATH, page.url()).href,
    ]);
  });
});

type Snapshot = { id: string };

type ManifestResponse = {
  id: string;
  scope: string;
  start_url: string;
  display: string;
  icons: {
    src: string;
  }[];
};

async function waitForAppPwaControl(page: Page): Promise<string> {
  const scope = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;

    return registration.scope;
  });

  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  return scope;
}

async function registerPwaWorkerDirectly(page: Page): Promise<void> {
  await page.evaluate(
    async ({ scriptUrl, workerScope }) => {
      await navigator.serviceWorker.register(scriptUrl, {
        scope: workerScope,
      });
      await navigator.serviceWorker.ready;
    },
    { scriptUrl: PWA_SERVICE_WORKER_PATH, workerScope: PWA_SCOPE },
  );
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

async function expectSnapshotIds(page: Page, expectedIds: readonly string[]): Promise<void> {
  await expect
    .poll(async () => {
      const snapshots = await readSnapshots(page);

      return expectedIds.every((id) => snapshots.some((snapshot) => snapshot.id === id));
    })
    .toBe(true);
}

async function readSnapshots(page: Page): Promise<Snapshot[]> {
  return page.evaluate(
    async ({ databaseName, storeName }) => {
      const databases = await indexedDB.databases();

      if (databases.every((database) => database.name !== databaseName)) return [];

      return new Promise<Snapshot[]>((resolve, reject) => {
        const openRequest = indexedDB.open(databaseName);

        openRequest.addEventListener("error", () => {
          reject(openRequest.error ?? new Error("Could not open the PWA test database."));
        });
        openRequest.addEventListener("success", () => {
          const database = openRequest.result;
          const transaction = database.transaction(storeName, "readonly");
          const recordsRequest = transaction.objectStore(storeName).getAll();

          recordsRequest.addEventListener("error", () => {
            database.close();
            reject(recordsRequest.error ?? new Error("Could not read PWA test snapshots."));
          });
          recordsRequest.addEventListener("success", () => {
            database.close();
            resolve(recordsRequest.result);
          });
        });
      });
    },
    {
      databaseName: PWA_DATABASE_NAME,
      storeName: PWA_POST_SNAPSHOT_STORE,
    },
  );
}

/** Every saved record and cached response as text. */
async function readStoredText(page: Page): Promise<string> {
  const snapshots = await readSnapshots(page);
  const saved = await page.evaluate(async () => {
    const texts = [JSON.stringify({ ...localStorage })];

    for (const name of await caches.keys()) {
      const cache = await caches.open(name);

      for (const request of await cache.keys()) {
        const response = await cache.match(request);

        if (response) texts.push(await response.text());
      }
    }

    return texts;
  });

  return [JSON.stringify(snapshots), ...saved].join("\n");
}

async function readPwaCacheUrls(page: Page): Promise<string[]> {
  return page.evaluate(async (cachePrefix) => {
    const allCacheNames = await caches.keys();
    const cacheNames = allCacheNames.filter((name) => name.startsWith(cachePrefix));
    const cachedRequests = await Promise.all(
      cacheNames.map(async (cacheName) => {
        const cache = await caches.open(cacheName);

        return cache.keys();
      }),
    );

    return cachedRequests.flat().map((request) => request.url);
  }, PWA_CACHE_PREFIX);
}

function postPath(post: PwaTestPost): string {
  return `/objave/${post.slug}`;
}

function pwaTestPost(index: number): PwaTestPost {
  const post = PWA_TEST_POSTS[index];

  if (!post) throw new Error(`Missing PWA test post at index ${String(index)}.`);

  return post;
}
