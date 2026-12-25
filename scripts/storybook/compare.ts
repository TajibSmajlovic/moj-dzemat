import sharp from "sharp";

import type { Capture } from "./capture";
import type { Figure, Finding } from "./visual-report";

type Captures = { before: Capture; after: Capture };

// Chrome sometimes rounds the colours of see-through parts differently, by up to 2 of 255 levels.
const roundingError = 2;

export async function compare({ before, after }: Captures): Promise<Finding | undefined> {
  const figures = figuresOf({ before, after });
  const reasons = failureReasons({ before, after });

  if (reasons.length) return { kind: "Capture failed", reasons, figures };

  if (before.kind === "image" && after.kind === "image") {
    return compareImages(before.png, after.png, figures);
  }

  if (after.kind === "image") return { kind: "Added", figures };
  if (before.kind === "image") return { kind: "Removed", figures };
}

function figuresOf({ before, after }: Captures): Figure[] {
  const figures: Figure[] = [];

  if (before.kind === "image") figures.push({ label: "Before", png: before.png });
  if (after.kind === "image") figures.push({ label: "After", png: after.png });

  return figures;
}

function failureReasons({ before, after }: Captures): string[] {
  const reasons: string[] = [];

  if (before.kind === "failed") reasons.push(`Before · ${before.reason}`);
  if (after.kind === "failed") reasons.push(`After · ${after.reason}`);

  return reasons;
}

async function compareImages(
  before: Buffer,
  after: Buffer,
  figures: Figure[],
): Promise<Finding | undefined> {
  const [old, current] = await Promise.all([pixels(before), pixels(after)]);
  const { width, height } = current.info;

  if (old.info.width !== width || old.info.height !== height) {
    return {
      kind: "Changed",
      figures,
      sizes: { before: [old.info.width, old.info.height], after: [width, height] },
    };
  }

  const changes = changedPixels(old.data, current.data);

  if (!changes.size) return;
  const diff = await sharp(highlight(current.data, changes), {
    raw: { width, height, channels: 4 },
  })
    .png()
    .toBuffer();

  return { kind: "Changed", figures: [...figures, { label: "Pixel diff", png: diff }] };
}

/** Returns where each changed pixel starts in the image data. */
function changedPixels(before: Buffer, after: Buffer): Set<number> {
  const changes = new Set<number>();

  for (let i = 0; i < after.length; i++) {
    if (Math.abs(before.readUInt8(i) - after.readUInt8(i)) > roundingError) {
      changes.add(i - (i % 4));
    }
  }

  return changes;
}

/** Fades unchanged pixels and paints changed ones red. */
function highlight(image: Buffer, changes: Set<number>): Buffer {
  const diff = Buffer.from(image);

  for (let i = 0; i < diff.length; i += 4) {
    if (changes.has(i)) {
      diff.writeUInt32BE(0xe3_1b_65_ff, i);
    } else {
      diff[i + 3] = 64;
    }
  }

  return diff;
}

function pixels(png: Buffer) {
  return sharp(png).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
}
