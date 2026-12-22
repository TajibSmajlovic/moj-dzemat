import { savePostEvents } from "#app/features/posts/admin/post-event-persist.server";
import { createImageRows } from "#app/features/posts/admin/post-images.server";
import { reconcilePostVideos } from "#app/features/posts/admin/post-videos.server";
import type { SubmittedPostEvent } from "#app/features/posts/post-event-schema";
import { postNotificationResolverHref } from "#app/features/posts/post-routes";
import type { PostStatusValue } from "#app/features/posts/post-status";
import type { PostTypeValue } from "#app/features/posts/post-type";
import type { ParsedVideo } from "#app/features/posts/post-video";
import {
  cancelPostNotificationWork,
  kickWebPushDispatcher,
  recordFirstPublicationDecision,
  type PublicationDecision,
} from "#app/features/web-push/post-publication.server";
import { freeSlug } from "#app/lib/slugify";
import { isPrismaKnownRequestError, prisma } from "#app/server/db.server";
import { FormError } from "#app/server/form-error.server";
import type { ImageAltTextUpdate, ProcessedUpload } from "#app/server/image-upload.server";

/**
   Single source of truth for "write a post to the DB". Wraps the slug
   uniqueness check, Post create/update, image inserts and alt-text updates,
   videos, and event times in one `prisma.$transaction` so a failure anywhere
   never leaves a partly updated post behind.
 */

export type PersistPostArgs = {
  authorId: string;
  body: string;
  events: SubmittedPostEvent[];
  existingId: string | null;
  createId?: string;
  featured: boolean;
  featuredUntil: Date | null;
  intent: "create" | "update";
  notifyOnPublish: boolean;
  pinned: boolean;
  pinnedUntil: Date | null;
  processedImages: ProcessedUpload[];
  projectId: string | null;
  imageAltTextUpdates: ImageAltTextUpdate[];
  slug: string;
  /**
     `suffix` stores the next free `slug-2`, `slug-3`, … when the slug is
     taken; used for slugs the server derived from the title. `reject`
     returns the slug field error for a slug the editor typed.
   */
  slugOnConflict: "suffix" | "reject";
  status: PostStatusValue;
  title: string;
  type: PostTypeValue;
  videoInputs: ParsedVideo[];
};

export type PersistedPost = {
  id: string;
  slug: string;
  status: PostStatusValue;
  notificationDecision: PublicationDecision;
};

export async function persistPostAndImages(args: PersistPostArgs): Promise<PersistedPost> {
  const now = new Date();
  const saved = await prisma.$transaction(async (tx) => {
    const {
      authorId,
      body,
      existingId,
      featured,
      featuredUntil,
      intent,
      notifyOnPublish,
      pinned,
      pinnedUntil,
      processedImages,
      projectId,
      imageAltTextUpdates,
      slugOnConflict,
      status,
      title,
      type,
      videoInputs,
    } = args;

    // A retry must find the original post before slug suffixing can create a second one.
    if (args.createId) {
      const saved = await tx.post.findUnique({
        where: { id: args.createId, authorId },
        select: { id: true, slug: true, status: true },
      });

      if (saved) return { ...saved, notificationDecision: "existing" as const };
    }

    const isTaken = async (candidate: string) =>
      (await tx.post.findFirst({
        where: existingId ? { slug: candidate, NOT: { id: existingId } } : { slug: candidate },
        select: { id: true },
      })) !== null;

    const slug = slugOnConflict === "suffix" ? await freeSlug(args.slug, isTaken) : args.slug;

    if (slugOnConflict === "reject" && (await isTaken(slug))) {
      throw new FormError("Ovaj dio URL-a je već zauzet. Odaberite drugi.", {
        fieldErrors: { slug: ["Slug je već zauzet. Odaberite drugi."] },
      });
    }

    if (
      projectId &&
      !(await tx.project.findUnique({ where: { id: projectId }, select: { id: true } }))
    ) {
      throw new FormError("Odabrani projekat više ne postoji. Odaberite drugi.", {
        fieldErrors: { projectId: ["Projekat više ne postoji. Odaberite drugi."] },
      });
    }

    const existingPost =
      intent === "update" && existingId
        ? await tx.post.findUnique({
            where: { id: existingId },
            select: { status: true },
          })
        : null;
    const shouldStampPublishedAt =
      status === "published" && (!existingPost || existingPost.status === "draft");
    const shouldCancelNotification = status === "draft" && existingPost?.status === "published";

    const post =
      intent === "update" && existingId
        ? await tx.post.update({
            where: { id: existingId },
            data: {
              title,
              slug,
              type,
              body,
              featured,
              featuredUntil,
              pinned,
              pinnedUntil,
              notifyOnPublish,
              projectId,
              status,
              ...(shouldStampPublishedAt && { publishedAt: now }),
            },
            select: {
              id: true,
              slug: true,
              status: true,
              title: true,
              notifyOnPublish: true,
            },
          })
        : await tx.post.create({
            data: {
              id: args.createId,
              title,
              slug,
              type,
              body,
              featured,
              featuredUntil,
              pinned,
              pinnedUntil,
              notifyOnPublish,
              projectId,
              status,
              authorId,
              ...(status === "published" && { publishedAt: now }),
            },
            select: {
              id: true,
              slug: true,
              status: true,
              title: true,
              notifyOnPublish: true,
            },
          });

    await createImageRows(tx, post.id, processedImages);
    await reconcilePostVideos(tx, post.id, videoInputs);
    await savePostEvents(tx, post.id, args.events);

    if (intent === "update" && existingId && imageAltTextUpdates.length > 0) {
      await Promise.all(
        imageAltTextUpdates.map((image) =>
          tx.postImage.updateMany({
            where: { id: image.id, postId: existingId },
            data: { altText: image.altText },
          }),
        ),
      );
    }

    let notificationDecision: PublicationDecision = "not-applicable";

    if (shouldStampPublishedAt) {
      notificationDecision = await recordFirstPublicationDecision(
        tx,
        { ...post, resolverPath: postNotificationResolverHref(post.id) },
        now,
      );
    } else if (shouldCancelNotification) {
      await cancelPostNotificationWork(tx, post.id, now);
    }

    return { ...post, notificationDecision };
  });

  if (saved.notificationDecision === "queued") {
    kickWebPushDispatcher({ bypassCooldown: true });
  }

  return saved;
}

/**
   Detect a Prisma unique-constraint violation on the `slug` column.
   Used by the action layer to translate concurrent-create races into a
   field-level form error rather than a 500.
 */
export function isSlugConflict(error: unknown): boolean {
  return (
    isPrismaKnownRequestError(error, "P2002") &&
    Array.isArray(error.meta?.target) &&
    error.meta.target.includes("slug")
  );
}
