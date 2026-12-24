import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp, { type Sharp } from "sharp";

import { PWA_THEME_COLOR } from "../../app/features/pwa/pwa-config";
import { LaunchMark, PWA_LAUNCH_IMAGES } from "../../app/features/pwa/pwa-launch-screen";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.resolve(scriptDirectory, "../../public");

const logo = path.join(publicDirectory, "logo.svg");
// Its thicker lines stay visible in a browser tab.
const favicon = path.join(publicDirectory, "favicon.svg");
// Reaches every edge, for systems that cut the icon shape themselves.
const appIcon = path.join(scriptDirectory, "app-icon.svg");
const notificationBadge = path.join(scriptDirectory, "notification-badge.svg");

// The app icon keeps its mark inside the circle Android may cut. iOS cuts only
// the corners, so its icon is cropped until the mark is as large as in the logo.
const appleTouchCrop = { left: 51, top: 51, width: 410, height: 410 };

const pngOptions = {
  adaptiveFiltering: false,
  compressionLevel: 9,
  palette: false,
};

async function writeIcon(artwork: Sharp, size: number, fileName: string): Promise<void> {
  await artwork.resize(size, size).png(pngOptions).toFile(path.join(publicDirectory, fileName));
}

// The same width as in launch-screen.css, so the picture does not jump when the app takes over.
const LAUNCH_MARK_WIDTH = 240;
const launchMark = Buffer.from(renderToStaticMarkup(createElement(LaunchMark)));

async function writeLaunchImage({
  href,
  width,
  height,
  ratio,
}: (typeof PWA_LAUNCH_IMAGES)[number]): Promise<void> {
  const mark = await sharp(launchMark)
    .resize(LAUNCH_MARK_WIDTH * ratio)
    .toBuffer();

  await sharp({ create: { width, height, channels: 3, background: PWA_THEME_COLOR } })
    .composite([{ input: mark }])
    .png({ ...pngOptions, palette: true })
    .toFile(path.join(publicDirectory, href));
}

await fs.mkdir(path.join(publicDirectory, "launch"), { recursive: true });
await Promise.all([
  ...PWA_LAUNCH_IMAGES.map((image) => writeLaunchImage(image)),
  writeIcon(sharp(favicon), 32, "favicon-32x32.png"),
  writeIcon(sharp(logo), 512, "logo.png"),
  writeIcon(sharp(logo), 192, "pwa-icon-192.png"),
  writeIcon(sharp(logo), 512, "pwa-icon-512.png"),
  writeIcon(sharp(appIcon), 512, "pwa-icon-maskable-512.png"),
  writeIcon(sharp(appIcon).extract(appleTouchCrop), 180, "apple-touch-icon.png"),
  writeIcon(sharp(notificationBadge), 96, "notification-badge.png"),
]);
