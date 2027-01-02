import { data } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";
import { parseFormData } from "@mjackson/form-data-parser";
import type { Prisma } from "#generated/prisma/client";

import {
  persistPostAndImages,
  type PersistedPost,
} from "#app/features/posts/admin/post-persist.server";
import { announcePublication } from "#app/features/posts/admin/post-publication.server";
import { resolveVideoInputs } from "#app/features/posts/admin/post-videos.server";
import { adminEventHref, adminPostPreviewHref, postHref } from "#app/features/posts/post-routes";
import { PostFormSchema, UNDATED_EVENT_MESSAGE } from "#app/features/posts/post-schema";
import { slugFromTitle } from "#app/features/posts/post-slug";
import type { PostStatusValue } from "#app/features/posts/post-status";
import { POST_TYPE_DATES, type PostTypeValue } from "#app/features/posts/post-type";
import type { ParsedVideo } from "#app/features/posts/post-video";
import {
  cancelPostNotificationWork,
  kickWebPushDispatcher,
  type PublicationDecision,
} from "#app/features/web-push/post-publication.server";
import { createIdFrom, requireId } from "#app/lib/id";
import { invariantResponse } from "#app/lib/invariant";
import { createActionToast } from "#app/lib/toast";
import { MAX_UPLOAD_BYTES } from "#app/lib/upload-limits";
import { prisma } from "#app/server/db.server";
import { FormError } from "#app/server/form-error.server";
import {
  existingImageAltTextUpdates,
  processUploadedImages,
  type ImageAltTextUpdate,
  type ProcessedUpload,
} from "#app/server/image-upload.server";
import { logger } from "#app/server/logger.server";
import { sanitizeRichText } from "#app/server/rich-text.server";
import { redirectWithToast } from "#app/server/toast.server";

/**
   Repeating either change does nothing. Two editors can answer the same
   question, and the second must not undo the first or give a new date.
   An event without a date stays a draft.
 */
export async function setPostStatus(postId: string, status: PostStatusValue, userId: string) {
  const { type, decision } = await prisma.$transaction(async (tx) => {
    const post = await tx.post.findUnique({
      where: { id: postId },
      select: { id: true, type: true, status: true, _count: { select: { events: true } } },
    });

    invariantResponse(post, "Objava nije pronađena.", { status: 404 });

    return { type: post.type, decision: await changeStatus(tx, post, status) };
  });

  if (decision === "undated") {
    return createActionToast({ action: "error", description: UNDATED_EVENT_MESSAGE });
  }

  if (decision === "queued") {
    kickWebPushDispatcher({ bypassCooldown: true });
  }

  logger.info({ postId, userId, status }, "post status set");

  return createActionToast({
    action: "update",
    description: savedText(type)[decision === "queued" ? "announced" : status],
  });
}

async function changeStatus(
  tx: Prisma.TransactionClient,
  post: { id: string; type: PostTypeValue; status: PostStatusValue; _count: { events: number } },
  status: PostStatusValue,
): Promise<PublicationDecision | "undated"> {
  if (post.status === status) return "not-applicable";

  const now = new Date();

  if (status === "draft") {
    await tx.post.update({ where: { id: post.id }, data: { status } });
    await cancelPostNotificationWork(tx, post.id, now);

    return "not-applicable";
  }

  if (POST_TYPE_DATES[post.type].required && post._count.events === 0) return "undated";

  await tx.post.update({ where: { id: post.id }, data: { status, publishedAt: now } });

  return announcePublication(tx, post.id, now);
}

/** "Događaj" is masculine and "objava" feminine, so each needs sentences of its own. */
function savedText(type: PostTypeValue) {
  return type === "dogadjaj"
    ? {
        create: "Događaj je uspješno dodan.",
        update: "Događaj je uspješno ažuriran.",
        published: "Događaj je objavljen.",
        announced: "Događaj je objavljen. Obavijest je zakazana za slanje.",
        draft: "Događaj je sakriven.",
      }
    : {
        create: "Objava je uspješno dodana.",
        update: "Objava je uspješno ažurirana.",
        published: "Objava je objavljena.",
        announced: "Objava je objavljena. Obavijest je zakazana za slanje.",
        draft: "Objava je sakrivena.",
      };
}

export async function deletePost(postId: string, userId: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { title: true, slug: true, type: true },
  });

  await prisma.$transaction(async (tx) => {
    await cancelPostNotificationWork(tx, postId, new Date());
    await tx.post.deleteMany({ where: { id: postId } });
  });

  logger.info({ postId, userId, slug: post?.slug, type: post?.type }, "post deleted");

  return createActionToast({ action: "delete", description: deletedText(post) });
}

/** Another editor can delete the post first, and then its title is gone. */
function deletedText(post: { title: string; type: PostTypeValue } | null): string {
  if (!post) return "Objava je obrisana.";

  return post.type === "dogadjaj"
    ? `Događaj "${post.title}" obrisan.`
    : `Objava "${post.title}" obrisana.`;
}

type CreateOrUpdateArgs = {
  canLinkProjects?: boolean;
  formData: FormData;
  authorId: string;
  intent: "create" | "update";
};

export async function parsePostFormData(request: Request): Promise<FormData> {
  return parseFormData(request, {
    maxFileSize: MAX_UPLOAD_BYTES,
  });
}

/**
   Validates text fields, pre-processes images, then commits the post + image
   rows in one short transaction. An event then opens on its own admin page, any
   other published post publicly, and a draft in the admin preview.
 */
export async function createOrUpdatePostFromForm({
  formData,
  authorId,
  intent,
  canLinkProjects = false,
}: CreateOrUpdateArgs) {
  invariantResponse(canLinkProjects || !formData.has("projectId"), "Pristup odbijen.", {
    status: 403,
  });
  // A new post's slug follows its title unless the editor typed one. The
  // server derives it, so the browser's copy (or its absence without
  // JavaScript) never decides the stored slug.
  const slugFollowsTitle = intent === "create" && formData.get("slugSource") === "title";

  if (slugFollowsTitle) {
    const title = formData.get("title");

    formData.set("slug", slugFromTitle(typeof title === "string" ? title : ""));
  }

  const submission = parseWithZod(formData, { schema: PostFormSchema });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  const {
    title,
    slug,
    type,
    body: rawBody,
    events,
    signups,
    publish,
    notifyOnPublish,
    featured,
    featuredUntil,
    pinned,
    pinnedUntil,
    projectId,
  } = submission.value;
  const body = sanitizeRichText(rawBody);

  if (!body) {
    return data(
      {
        result: submission.reply({
          fieldErrors: { body: ["Tekst je obavezan."] },
        }),
      },
      { status: 400 },
    );
  }

  const status: PostStatusValue = publish ? "published" : "draft";
  const existingId = intent === "update" ? requireId(formData.get("id")) : null;

  let processedImages: ProcessedUpload[];
  let imageAltTextUpdates: ImageAltTextUpdate[];
  let videoInputs: ParsedVideo[];

  try {
    imageAltTextUpdates = existingImageAltTextUpdates(formData);
    processedImages = await processUploadedImages(formData);
    videoInputs = resolveVideoInputs(formData);
  } catch (error) {
    if (error instanceof FormError) {
      return data(
        {
          result: submission.reply({ formErrors: [error.message] }),
        },
        { status: 400 },
      );
    }

    throw error;
  }

  let savedPost: PersistedPost;

  try {
    savedPost = await persistPostAndImages({
      authorId,
      body,
      events,
      signups,
      existingId,
      createId: intent === "create" ? createIdFrom(formData) : undefined,
      featured,
      featuredUntil,
      intent,
      notifyOnPublish,
      pinned,
      pinnedUntil,
      processedImages,
      projectId: formData.has("projectId") ? projectId : undefined,
      imageAltTextUpdates,
      slug,
      slugOnConflict: slugFollowsTitle ? "suffix" : "reject",
      status,
      title,
      type,
      videoInputs,
    });

    logger.info(
      {
        authorId,
        postId: savedPost.id,
        intent,
        slug: savedPost.slug,
        status: savedPost.status,
        type,
        imageCount: processedImages.length,
        videoCount: videoInputs.length,
        eventCount: events.length,
      },
      "post saved",
    );
  } catch (error) {
    if (error instanceof FormError) {
      if (error.fieldErrors?.slug) {
        logger.warn({ authorId, intent, slug }, "post save rejected because of duplicate slug");
      }

      return data(
        {
          result: submission.reply(
            error.fieldErrors
              ? { fieldErrors: error.fieldErrors }
              : { formErrors: [error.message] },
          ),
        },
        { status: 400 },
      );
    }

    throw error;
  }

  const announced = savedPost.notificationDecision === "queued";

  return redirectWithToast(
    savedPostHref(savedPost, type),
    createActionToast({
      action: intent,
      description: savedText(type)[announced ? "announced" : intent],
    }),
  );
}

function savedPostHref({ id, slug, status }: PersistedPost, type: PostTypeValue): string {
  if (type === "dogadjaj") return adminEventHref(id);

  return status === "published" ? postHref(slug) : adminPostPreviewHref(id);
}
