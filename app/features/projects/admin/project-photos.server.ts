import { MAX_PROJECT_IMAGES } from "#app/features/projects/project-schema";
import { prisma } from "#app/server/db.server";
import { FormError } from "#app/server/form-error.server";
import type { ImageAltTextUpdate, ProcessedUpload } from "#app/server/image-upload.server";
import { logger } from "#app/server/logger.server";

const photoOrder = [{ position: "asc" }, { id: "asc" }] as const;

export async function getProjectPhotos(projectId: string) {
  return prisma.projectImage.findMany({
    where: { projectId },
    orderBy: [...photoOrder],
    select: { id: true, altText: true, width: true, height: true },
  });
}

export async function addProjectPhotos(
  projectId: string,
  images: ProcessedUpload[],
  userId: string,
) {
  await prisma.$transaction(async (tx) => {
    const { _count, _max } = await tx.projectImage.aggregate({
      where: { projectId },
      _count: true,
      _max: { position: true },
    });

    if (_count + images.length > MAX_PROJECT_IMAGES) {
      throw new FormError(`Projekat može imati najviše ${MAX_PROJECT_IMAGES} fotografija.`);
    }

    const first = (_max.position ?? -1) + 1;

    for (const [index, image] of images.entries()) {
      await tx.projectImage.create({ data: { ...image, projectId, position: first + index } });
    }
  });

  logger.info({ projectId, userId, count: images.length }, "project photos added");
}

export async function describeProjectPhoto(projectId: string, { id, altText }: ImageAltTextUpdate) {
  await prisma.projectImage.updateMany({ where: { id, projectId }, data: { altText } });
}

/** The first photo is the cover, so the chosen one moves to the front. */
export async function makeProjectCover(projectId: string, photoId: string) {
  await prisma.$transaction(async (tx) => {
    const photos = await tx.projectImage.findMany({
      where: { projectId },
      orderBy: [...photoOrder],
      select: { id: true },
    });
    const cover = photos.filter(({ id }) => id === photoId);
    const others = photos.filter(({ id }) => id !== photoId);

    for (const [position, { id }] of [...cover, ...others].entries()) {
      await tx.projectImage.update({ where: { id }, data: { position } });
    }
  });
}

export async function deleteProjectPhoto(projectId: string, photoId: string, userId: string) {
  await prisma.projectImage.deleteMany({ where: { id: photoId, projectId } });
  logger.info({ projectId, photoId, userId }, "project photo deleted");
}
