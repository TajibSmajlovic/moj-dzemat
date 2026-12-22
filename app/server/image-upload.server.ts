import { MAX_IMAGE_ALT_TEXT_LENGTH } from "#app/lib/upload-limits";
import { FormError } from "#app/server/form-error.server";
import { processImage } from "#app/server/image.server";
import { logger } from "#app/server/logger.server";

/**
   Reads photos and their descriptions out of a multipart admin form. The
   feature that owns the photos stores them.
 */

export type ProcessedUpload = Awaited<ReturnType<typeof processImage>> & {
  altText: string | null;
};

export type ImageAltTextUpdate = { id: string; altText: string | null };

type UploadedPart = {
  arrayBuffer(): Promise<ArrayBuffer>;
  readonly size: number;
  readonly type: string;
};

function isUploadedPart(value: unknown): value is UploadedPart {
  return (
    typeof value === "object" &&
    value !== null &&
    "arrayBuffer" in value &&
    typeof (value as UploadedPart).arrayBuffer === "function"
  );
}

function uploadedFiles(formData: FormData, name: string): UploadedPart[] {
  const out: UploadedPart[] = [];

  for (const entry of formData.getAll(name)) {
    if (isUploadedPart(entry)) {
      out.push(entry);
    }
  }

  return out.filter((file) => file.size > 0);
}

function normalizeAltText(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const normalized = value.replaceAll(/\s+/g, " ").trim();

  if (!normalized) return null;

  if (normalized.length > MAX_IMAGE_ALT_TEXT_LENGTH) {
    throw new FormError(`Opis slike može imati najviše ${MAX_IMAGE_ALT_TEXT_LENGTH} znakova.`);
  }

  return normalized;
}

function newImageAltTexts(formData: FormData, imageCount: number): (string | null)[] {
  const rawValues = formData.getAll("newImageAltText");

  return Array.from({ length: imageCount }, (_, index) =>
    normalizeAltText(rawValues[index] ?? null),
  );
}

/**
   Read every `imageAltText:<id>` pair from the edit form and normalize
   them in one pass. Returned in submission order; callers should run
   the updates inside the same transaction that touches the owning record.
 */
export function existingImageAltTextUpdates(formData: FormData): ImageAltTextUpdate[] {
  const updates: ImageAltTextUpdate[] = [];

  for (const [key, value] of formData) {
    if (!key.startsWith("imageAltText:")) continue;

    const id = key.slice("imageAltText:".length);

    if (!id) continue;

    updates.push({ id, altText: normalizeAltText(value) });
  }

  return updates;
}

/**
   Pull every `images` part out of the multipart body, run each through
   sharp, and attach the per-file alt text the admin entered alongside.
   Throws a `FormError` for user-facing problems (bad format, oversize,
   sharp failure) so the action layer can map it back onto the form.
 */
export async function processUploadedImages(formData: FormData): Promise<ProcessedUpload[]> {
  const realFiles = uploadedFiles(formData, "images");

  if (realFiles.length === 0) {
    return [];
  }

  const altTexts = newImageAltTexts(formData, realFiles.length);
  const processedImages: ProcessedUpload[] = [];

  for (const [index, file] of realFiles.entries()) {
    try {
      const processed = await processImage(
        await file.arrayBuffer(),
        file.type || "application/octet-stream",
      );

      processedImages.push({ ...processed, altText: altTexts[index] ?? null });
    } catch (error) {
      logger.warn(
        { contentType: file.type || "application/octet-stream", byteSize: file.size },
        "image upload rejected",
      );

      if (error instanceof Response) {
        throw new FormError((await error.text()) || "Obrada slike nije uspjela.");
      }

      throw new FormError(error instanceof Error ? error.message : "Obrada slike nije uspjela.");
    }
  }

  logger.debug({ count: processedImages.length }, "images preprocessed");

  return processedImages;
}
