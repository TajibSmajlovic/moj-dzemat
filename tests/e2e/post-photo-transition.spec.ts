import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";

import { postImageHref } from "../../app/features/posts/post-routes";
import { prisma } from "../../app/server/db.server";
import { createPost } from "../factories";

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("a photo stays visible as the article and the archive fade in", async ({ page }) => {
  const post = await createPost({
    title: "Fotografija na objavi",
    status: "published",
    publishedAt: new Date(),
    pinned: true,
  });

  try {
    const data = await sharp({ create: { width: 160, height: 90, channels: 3, background: "red" } })
      .png()
      .toBuffer();
    const photo = await prisma.postImage.create({
      data: {
        postId: post.id,
        data,
        contentType: "image/png",
        byteSize: data.byteLength,
        width: 160,
        height: 90,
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

// DOM visibility misses an opaque page snapshot covering the shared image.
// Check the rendered color just before the transition hands back to the page.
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
    for (const animation of animations) {
      const endTime = animation.effect?.getComputedTiming().endTime;

      if (typeof endTime !== "number") throw new TypeError("Expected a time-based view transition");
      animation.currentTime = endTime * 0.97;
    }
  });

  const clip = await image.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();

    return { x: x + width / 2, y: y + height / 2, width: 4, height: 4 };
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
