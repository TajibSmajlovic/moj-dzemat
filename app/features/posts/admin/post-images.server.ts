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

  const { _count, _max } = await tx.postImage.aggregate({
    where: { postId },
    _count: true,
    _max: { position: true },
  });
  const remaining = MAX_IMAGES_PER_POST - _count;

  if (remaining <= 0) {
    throw new FormError(`Objava već ima maksimalan broj slika (${MAX_IMAGES_PER_POST}).`);
  }

  if (processedImages.length > remaining) {
    throw new FormError(
      `Možete dodati još najviše ${remaining} ${remaining === 1 ? "sliku" : "slike"}.`,
    );
  }

  // Deleting an image leaves a gap, so the count can be lower than the last position.
  const first = (_max.position ?? -1) + 1;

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
          position: first + index,
        },
      }),
    ),
  );
}
