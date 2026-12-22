import { expect, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";

import { postImageHref } from "../../app/features/posts/post-routes";
import { prisma } from "../../app/server/db.server";
import { createPost } from "../factories";
import { test } from "./utils/test";

test.afterAll(async () => {
  await prisma.$disconnect();
});

const photos = [
  { name: "a photo", type: "obavijest", width: 160, height: 90 },
  { name: "a landscape obituary", type: "smrtovnica", width: 160, height: 113 },
  { name: "a portrait obituary", type: "smrtovnica", width: 113, height: 160 },
] as const;

for (const { name, type, width, height } of photos) {
  test(`${name} stays visible as the article and the archive fade in`, async ({ page }) => {
    const post = await createPost({
      title: "Fotografija na objavi",
      type,
      status: "published",
      publishedAt: new Date(),
      pinned: true,
    });

    try {
      const data = await sharp({ create: { width, height, channels: 3, background: "red" } })
        .png()
        .toBuffer();
      const photo = await prisma.postImage.create({
        data: {
          postId: post.id,
          data,
          contentType: "image/png",
          byteSize: data.byteLength,
          width,
          height,
          position: 0,
        },
      });

      await page.goto("/objave");
      const image = page.locator(`main img[src="${postImageHref(photo.id)}"]`);

      await image.evaluate((element: HTMLImageElement) => element.decode());
      await page.addStyleTag({
        content: `::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) {
        animation-play-state: paused !important;
      }`,
      });

      await page.getByRole("link", { name: post.title, exact: true }).click();
      await expectRedPhoto(page, image);
      await page.getByRole("button", { name: "Nazad na listu" }).click();
      await expectRedPhoto(page, image);
    } finally {
      await prisma.post.delete({ where: { id: post.id } });
    }
  });
}

// DOM visibility misses an opaque page snapshot covering the shared image. Check the
// rendered color between the two pages, when only a shared photo is still solid, and
// just before the transition hands back to the page.
async function expectRedPhoto(page: Page, image: Locator) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .some(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName === "view-transition-route-in",
      ),
  );
  const transitions = await page.evaluateHandle(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.pseudoElement?.startsWith("::view-transition"),
      ),
  );

  await transitions.evaluate((animations) => {
    for (const animation of animations) animation.currentTime = 95;
  });
  expect(await solidRedPixels(page)).toBeGreaterThan(5000);

  await transitions.evaluate((animations) => {
    for (const animation of animations) {
      const endTime = animation.effect?.getComputedTiming().endTime;

      if (typeof endTime !== "number") throw new TypeError("Expected a time-based view transition");
      animation.currentTime = endTime * 0.97;
    }
  });

  const clip = await image.evaluate((element) => {
    const { x, width, top, bottom } = element.getBoundingClientRect();

    // A portrait poster continues below the screen.
    return { x: x + width / 2, y: (top + Math.min(bottom, innerHeight)) / 2, width: 4, height: 4 };
  });
  const sample = await page.screenshot({ clip });

  await transitions.evaluate((animations) => {
    for (const animation of animations) animation.finish();
  });
  await transitions.dispose();

  const [red, green, blue] = await sharp(sample).resize(1, 1).removeAlpha().raw().toBuffer();

  expect(red).toBeGreaterThan(225);
  expect(green).toBeLessThan(30);
  expect(blue).toBeLessThan(30);
}

async function solidRedPixels(page: Page) {
  const { data, info } = await sharp(await page.screenshot())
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
