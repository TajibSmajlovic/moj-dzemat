import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp, { type Sharp } from "sharp";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.resolve(scriptDirectory, "../../public");

const logo = path.join(publicDirectory, "logo.svg");
// Reaches every edge, for systems that cut the icon shape themselves.
const appIcon = path.join(scriptDirectory, "app-icon.svg");
const notificationBadge = path.join(scriptDirectory, "notification-badge.svg");

// The app icon keeps its mark inside the circle Android may cut. iOS cuts only
// the corners, so its icon is cropped until the mark is as large as in the logo.
const appleTouchCrop = { left: 39, top: 39, width: 434, height: 434 };

const pngOptions = {
  adaptiveFiltering: false,
  compressionLevel: 9,
  palette: false,
};

async function writeIcon(artwork: Sharp, size: number, fileName: string): Promise<void> {
  await artwork.resize(size, size).png(pngOptions).toFile(path.join(publicDirectory, fileName));
}

await Promise.all([
  writeIcon(sharp(logo), 32, "favicon-32x32.png"),
  writeIcon(sharp(logo), 512, "logo.png"),
  writeIcon(sharp(logo), 192, "pwa-icon-192.png"),
  writeIcon(sharp(logo), 512, "pwa-icon-512.png"),
  writeIcon(sharp(appIcon), 512, "pwa-icon-maskable-512.png"),
  writeIcon(sharp(appIcon).extract(appleTouchCrop), 180, "apple-touch-icon.png"),
  writeIcon(sharp(notificationBadge), 96, "notification-badge.png"),
]);
