import type { Prisma } from "#generated/prisma/client";

import { MAX_IMAGES_PER_POST } from "#app/features/posts/post-schema";
import { FormError } from "#app/server/form-error.server";
import type { ProcessedUpload } from "#app/server/image-upload.server";

type TxClient = Prisma.TransactionClient;

export async function createImageRows(
  tx: TxClient,
  postId: string,
  processedImages: ProcessedUpload[],
) {
  if (processedImages.length === 0) return;

  const currentCount = await tx.postImage.count({ where: { postId } });
  const remaining = MAX_IMAGES_PER_POST - currentCount;

  if (remaining <= 0) {
    throw new FormError(`Objava već ima maksimalan broj slika (${MAX_IMAGES_PER_POST}).`);
  }

  if (processedImages.length > remaining) {
    throw new FormError(
      `Možete dodati još najviše ${remaining} ${remaining === 1 ? "sliku" : "slike"}.`,
    );
  }

  await Promise.all(
    processedImages.map((processed, index) =>
      tx.postImage.create({
        data: {
          postId,
          contentType: processed.contentType,
          altText: processed.altText,
          data: processed.data,
          byteSize: processed.byteSize,
          width: processed.width,
          height: processed.height,
          position: currentCount + index,
        },
      }),
    ),
  );
}
