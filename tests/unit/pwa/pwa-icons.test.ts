import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

const PUBLIC_DIRECTORY = path.resolve(import.meta.dirname, "../../../public");

describe("PWA install icons", () => {
  it.each([
    ["pwa-icon-192.png", 192],
    ["pwa-icon-512.png", 512],
  ])("provides a transparent %s at the declared size", async (fileName, size) => {
    const image = sharp(path.join(PUBLIC_DIRECTORY, fileName));
    const [metadata, statistics] = await Promise.all([image.metadata(), image.stats()]);

    expect(metadata).toMatchObject({
      format: "png",
      width: size,
      height: size,
      hasAlpha: true,
    });
    expect(statistics.isOpaque).toBe(false);
  });

  it("provides an opaque 512px maskable icon", async () => {
    const image = sharp(path.join(PUBLIC_DIRECTORY, "pwa-icon-maskable-512.png"));
    const [metadata, statistics] = await Promise.all([image.metadata(), image.stats()]);

    expect(metadata).toMatchObject({
      format: "png",
      width: 512,
      height: 512,
    });
    expect(statistics.isOpaque).toBe(true);
  });

  it("provides an opaque Apple icon, because iOS paints transparency black", async () => {
    const image = sharp(path.join(PUBLIC_DIRECTORY, "apple-touch-icon.png"));
    const [metadata, statistics] = await Promise.all([image.metadata(), image.stats()]);

    expect(metadata).toMatchObject({ format: "png", width: 180, height: 180 });
    expect(statistics.isOpaque).toBe(true);
  });

  it("provides a notification badge with a clear background, because Android draws only its shape", async () => {
    const { data, info } = await sharp(path.join(PUBLIC_DIRECTORY, "notification-badge.png"))
      .extractChannel("alpha")
      .raw()
      .toBuffer({ resolveWithObject: true });
    const visibleShare = data.filter((alpha) => alpha > 0).length / data.length;

    expect(info).toMatchObject({ width: 96, height: 96 });
    expect(visibleShare).toBeGreaterThan(0.2);
    expect(visibleShare).toBeLessThan(0.7);
  });
});
