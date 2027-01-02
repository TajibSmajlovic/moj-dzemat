import type { Prisma } from "#generated/prisma/client";

import { savePostEvents } from "#app/features/posts/admin/post-event-persist.server";
import { createImageRows } from "#app/features/posts/admin/post-images.server";
import { announcePublication } from "#app/features/posts/admin/post-publication.server";
import {
  createPostSignups,
  followSavedPost,
} from "#app/features/posts/admin/post-signups-persist.server";
import { reconcilePostVideos } from "#app/features/posts/admin/post-videos.server";
import type { SubmittedPostEvent } from "#app/features/posts/post-event-schema";
import type { PostStatusValue } from "#app/features/posts/post-status";
import type { PostTypeValue } from "#app/features/posts/post-type";
import type { ParsedVideo } from "#app/features/posts/post-video";
import type { SignupSettings } from "#app/features/posts/signups/signup";
import {
  cancelPostNotificationWork,
  kickWebPushDispatcher,
  type PublicationDecision,
} from "#app/features/web-push/post-publication.server";
import { freeSlug } from "#app/lib/slugify";
import { prisma } from "#app/server/db.server";
import { FormError } from "#app/server/form-error.server";
import type { ImageAltTextUpdate, ProcessedUpload } from "#app/server/image-upload.server";

/**
   Single source of truth for "write a post to the DB". Wraps the slug
   uniqueness check, Post create/update, image inserts and alt-text updates,
   videos, event times, and sign-ups in one `prisma.$transaction` so a failure anywhere
   never leaves a partly updated post behind.
 */

export type PersistPostArgs = {
  authorId: string;
  body: string;
  events: SubmittedPostEvent[];
  /** The sign-ups of a new event. For a saved one they change on the event page. */
  signups: SignupSettings | null;
  existingId: string | null;
  createId?: string;
  featured: boolean;
  featuredUntil: Date | null;
  intent: "create" | "update";
  notifyOnPublish: boolean;
  pinned: boolean;
  pinnedUntil: Date | null;
  processedImages: ProcessedUpload[];
  projectId: string | null | undefined;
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
      const message = "Ovaj dio URL-a je već zauzet. Odaberite drugi.";

      throw new FormError(message, { fieldErrors: { slug: [message] } });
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
      intent === "update" && existingId ? await readSavedPost(tx, existingId) : null;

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
              ...(projectId !== undefined && { projectId }),
              status,
              ...(shouldStampPublishedAt && { publishedAt: now }),
            },
            select: { id: true, slug: true, status: true },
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
              ...(projectId !== undefined && { projectId }),
              status,
              authorId,
              ...(status === "published" && { publishedAt: now }),
            },
            select: { id: true, slug: true, status: true },
          });

    await createImageRows(tx, post.id, processedImages);
    await reconcilePostVideos(tx, post.id, videoInputs);
    const { from, to } = await savePostEvents(tx, post.id, args.events, now);

    if (intent === "update") {
      await followSavedPost(tx, { postId: post.id, type, from, to, now });
    } else if (type === "dogadjaj" && args.signups) {
      await createPostSignups(tx, { postId: post.id, settings: args.signups, days: to, now });
    }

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
      notificationDecision = await announcePublication(tx, post.id, now);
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

async function readSavedPost(tx: Prisma.TransactionClient, id: string) {
  const post = await tx.post.findUnique({ where: { id }, select: { status: true } });

  if (!post) {
    throw new FormError(
      "Neko je u međuvremenu obrisao ovu objavu, pa izmjene nisu sačuvane. Kopirajte tekst ako vam treba.",
    );
  }

  return post;
}
