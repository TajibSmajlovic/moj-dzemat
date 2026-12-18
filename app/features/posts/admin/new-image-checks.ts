import { MAX_IMAGES_PER_POST } from "#app/features/posts/post-schema";
import { MAX_REQUEST_BYTES, MAX_UPLOAD_BYTES } from "#app/lib/upload-limits";

export const ACCEPTED_IMAGE_TYPES = "image/jpeg,image/png,image/webp";

const MB = 1024 * 1024;

/** Room left in the request for the title, body, and other fields. */
const OTHER_FIELDS_BYTES = MB;
const MAX_NEW_IMAGES_BYTES = MAX_REQUEST_BYTES - OTHER_FIELDS_BYTES;

type ImageCheck = { accepted: File[]; refusals: string[] };

/**
   Splits files the editor added into those the form keeps and the reasons
   for the rest, in the order added. Same limits as the server, so a save
   never fails on them after the form is sent.
 */
export function checkNewImages(
  files: File[],
  { kept, slots }: { kept: File[]; slots: number },
): ImageCheck {
  const accepted: File[] = [];
  const refusals: string[] = [];
  let totalBytes = kept.reduce((sum, file) => sum + file.size, 0);

  for (const file of files) {
    const reason = refusalReason(file, {
      slotsLeft: slots - kept.length - accepted.length,
      totalBytes,
    });

    if (reason) {
      refusals.push(`${file.name}: ${reason}`);
      continue;
    }

    accepted.push(file);
    totalBytes += file.size;
  }

  return { accepted, refusals };
}

function refusalReason(
  file: File,
  { slotsLeft, totalBytes }: { slotsLeft: number; totalBytes: number },
): string | null {
  if (!ACCEPTED_IMAGE_TYPES.split(",").includes(file.type)) {
    return "Ovaj format nije podržan. Koristite JPEG, PNG ili WebP.";
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return `Slika je veća od ${MAX_UPLOAD_BYTES / MB} MB.`;
  }

  if (slotsLeft <= 0) {
    return `Objava može imati najviše ${MAX_IMAGES_PER_POST} slike.`;
  }

  if (totalBytes + file.size > MAX_NEW_IMAGES_BYTES) {
    return `Nove slike zajedno mogu imati najviše ${MAX_NEW_IMAGES_BYTES / MB} MB. Dodajte manju sliku.`;
  }

  return null;
}
