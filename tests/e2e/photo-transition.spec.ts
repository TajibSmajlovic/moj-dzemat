import { expect, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";

import { postImageHref } from "../../app/features/posts/post-routes";
import { projectImageHref } from "../../app/features/projects/project-routes";
import { prisma } from "../../app/server/db.server";
import { createPost, createProject } from "../factories";
import { test } from "./utils/test";

type Photo = { type: "obavijest" | "smrtovnica"; width: number; height: number };

test.afterAll(async () => {
  await prisma.$disconnect();
});

const photos: (Photo & { name: string })[] = [
  { name: "a photo", type: "obavijest", width: 160, height: 90 },
  { name: "a landscape obituary", type: "smrtovnica", width: 160, height: 113 },
];

for (const { name, ...photo } of photos) {
  test(`${name} stays visible as the article and the archive fade in`, async ({ page }) => {
    await using post = await createPinnedPost(photo);

    await page.goto("/objave");
    await decodePhoto(post.image(page));
    await pauseTransitions(page);

    await page.getByRole("link", { name: post.title, exact: true }).click();
    await expectRedPhoto(page, post.image(page));
    await page.getByRole("button", { name: "Nazad na listu" }).click();
    await expectRedPhoto(page, post.image(page));
  });
}

test("a portrait obituary does not stretch while it opens and closes", async ({ page }) => {
  await using post = await createPinnedPost({ type: "smrtovnica", width: 113, height: 160 });

  await page.goto("/objave");
  await decodePhoto(post.image(page));
  await pauseTransitions(page);

  await page.getByRole("link", { name: post.title, exact: true }).click();
  await expectNoMovingPhoto(page);
  await page.getByRole("button", { name: "Nazad na listu" }).click();
  await expectNoMovingPhoto(page);
});

test("a card shows its badges before the page stops moving", async ({ page }) => {
  await using post = await createPinnedPost({ type: "obavijest", width: 160, height: 90 });
  const mainNavigation = page.getByRole("navigation", { name: "Glavna navigacija" });

  await page.goto("/");
  await decodePhoto(post.image(page));
  await pauseTransitions(page);

  await mainNavigation.getByRole("link", { name: "Objave", exact: true }).click();
  await expectOnPhoto(page, post.card(page), ["Na vrhu", "Obavijest"]);

  await page.getByRole("link", { name: post.title, exact: true }).click();
  await finishTransition(await transitionAnimations(page));
  await page.getByRole("button", { name: "Nazad na listu" }).click();
  await expectOnPhoto(page, post.card(page), ["Na vrhu", "Obavijest"]);

  await mainNavigation.getByRole("link", { name: "Početna", exact: true }).click();
  await expectOnPhoto(page, post.card(page), ["Na vrhu", "Obavijest"]);
});

test("a project cover moves between its card and its page", async ({ page }) => {
  await using project = await createProjectWithCover();

  await page.goto("/projekti");
  await decodePhoto(project.cover(page));
  await pauseTransitions(page);

  await page.getByRole("link", { name: project.name, exact: true }).click();
  await expectRedPhoto(page, project.cover(page));
  await page.getByRole("button", { name: "Nazad na projekte" }).click();
  await expectRedPhoto(page, project.cover(page));

  await page.getByRole("link", { name: project.name, exact: true }).click();
  await expectOnPhoto(page, page.getByRole("article"), ["Sve fotografije (2)"]);
});

test("a low project row on a phone does not stretch its cover", async ({ page }) => {
  await using project = await createProjectWithCover();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await project.cover(page).scrollIntoViewIfNeeded();
  await decodePhoto(project.cover(page));
  await pauseTransitions(page);

  await page.getByRole("link", { name: project.name, exact: true }).click();
  await expectNoMovingPhoto(page);
  await page.getByRole("button", { name: "Nazad na projekte" }).click();
  await expectNoMovingPhoto(page);
});

async function redPhoto(width: number, height: number) {
  const data = await sharp({ create: { width, height, channels: 3, background: "red" } })
    .png()
    .toBuffer();

  return {
    data: new Uint8Array(data),
    contentType: "image/png",
    byteSize: data.byteLength,
    width,
    height,
  };
}

async function createProjectWithCover() {
  const photo = await redPhoto(160, 90);
  const { id, name } = await createProject({
    name: "Projekat s naslovnom fotografijom",
    showOnHome: true,
    images: { create: [0, 1].map((position) => ({ ...photo, position })) },
  });
  const cover = await prisma.projectImage.findFirstOrThrow({
    where: { projectId: id, position: 0 },
    select: { id: true },
  });

  return {
    name,
    cover: (page: Page) => page.locator(`main img[src="${projectImageHref(cover.id)}"]`),
    [Symbol.asyncDispose]: async () => {
      await prisma.project.delete({ where: { id } });
    },
  };
}

async function createPinnedPost({ type, width, height }: Photo) {
  const post = await createPost({
    title: "Fotografija na objavi",
    type,
    status: "published",
    publishedAt: new Date(),
    pinned: true,
  });

  const remove = async () => {
    await prisma.post.delete({ where: { id: post.id } });
  };

  try {
    const { id } = await prisma.postImage.create({
      data: { ...(await redPhoto(width, height)), postId: post.id, position: 0 },
    });

    return {
      title: post.title,
      card: (page: Page) => page.getByRole("article").filter({ hasText: post.title }),
      image: (page: Page) => page.locator(`main img[src="${postImageHref(id)}"]`),
      [Symbol.asyncDispose]: remove,
    };
  } catch (error) {
    await remove();
    throw error;
  }
}

async function decodePhoto(image: Locator) {
  await image.evaluate((element: HTMLImageElement) => element.decode());
}

async function pauseTransitions(page: Page) {
  await page.addStyleTag({
    content: `::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) {
      animation-play-state: paused !important;
    }`,
  });
}

// DOM visibility misses an opaque page snapshot covering the shared image. Check the
// rendered color between the two pages, when only a shared photo is still solid, and
// just before the transition hands back to the page.
async function expectRedPhoto(page: Page, image: Locator) {
  const transition = await transitionAnimations(page);

  await seekBetweenPages(transition);
  expect(await solidRedPixels(page)).toBeGreaterThan(5000);

  await seekToLastFrame(transition);

  const clip = await image.evaluate((element) => {
    const { x, width, top, bottom } = element.getBoundingClientRect();

    // A portrait poster continues below the screen.
    return { x: x + width / 2, y: (top + Math.min(bottom, innerHeight)) / 2, width: 4, height: 4 };
  });

  expect(await solidRedPixels(page, clip)).toBe(16);
  await finishTransition(transition);
}

async function expectNoMovingPhoto(page: Page) {
  const transition = await transitionAnimations(page);

  await seekBetweenPages(transition);
  expect(await solidRedPixels(page)).toBe(0);
  await finishTransition(transition);
}

/** The photo is solid red, so a label under its snapshot shows up as red pixels. */
async function expectOnPhoto(page: Page, container: Locator, labels: string[]) {
  const transition = await transitionAnimations(page);

  await seekToLastFrame(transition);

  for (const label of labels) {
    const badge = await container.getByText(label, { exact: true }).boundingBox();

    if (!badge) throw new Error(`Expected "${label}" on the photo`);
    // The photo shows beside the rounded corners.
    const clip = {
      x: badge.x + badge.width / 4,
      y: badge.y + badge.height / 4,
      width: badge.width / 2,
      height: badge.height / 2,
    };

    expect(await solidRedPixels(page, clip), label).toBe(0);
  }

  await finishTransition(transition);
}

type TransitionAnimations = Awaited<ReturnType<typeof transitionAnimations>>;

async function transitionAnimations(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .some(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName === "view-transition-route-in",
      ),
  );

  return page.evaluateHandle(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.pseudoElement?.startsWith("::view-transition"),
      ),
  );
}

/** The old page is gone and the new one has barely started to show. */
async function seekBetweenPages(transition: TransitionAnimations) {
  await transition.evaluate((animations) => {
    for (const animation of animations) animation.currentTime = 95;
  });
}

async function seekToLastFrame(transition: TransitionAnimations) {
  await transition.evaluate((animations) => {
    for (const animation of animations) {
      const endTime = animation.effect?.getComputedTiming().endTime;

      if (typeof endTime !== "number") throw new TypeError("Expected a time-based view transition");
      animation.currentTime = endTime * 0.97;
    }
  });
}

async function finishTransition(transition: TransitionAnimations) {
  await transition.evaluate((animations) => {
    for (const animation of animations) animation.finish();
  });
  await transition.dispose();
}

async function solidRedPixels(
  page: Page,
  clip?: NonNullable<Parameters<Page["screenshot"]>[0]>["clip"],
) {
  const { data, info } = await sharp(await page.screenshot({ clip }))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let count = 0;

  for (let i = 0; i < data.length; i += info.channels) {
    const [red = 0, green = 0, blue = 0] = data.subarray(i, i + 3);

    if (red > 225 && green < 30 && blue < 30) count += 1;
  }

  return count;
}
