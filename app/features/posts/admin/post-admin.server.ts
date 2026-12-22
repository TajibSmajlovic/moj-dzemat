import { data } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";
import { parseFormData } from "@mjackson/form-data-parser";

import {
  isSlugConflict,
  persistPostAndImages,
  type PersistedPost,
} from "#app/features/posts/admin/post-persist.server";
import { resolveVideoInputs } from "#app/features/posts/admin/post-videos.server";
import {
  adminPostPreviewHref,
  postHref,
  postNotificationResolverHref,
} from "#app/features/posts/post-routes";
import { PostFormSchema } from "#app/features/posts/post-schema";
import { slugFromTitle } from "#app/features/posts/post-slug";
import type { PostStatusValue } from "#app/features/posts/post-status";
import type { ParsedVideo } from "#app/features/posts/post-video";
import {
  cancelPostNotificationWork,
  kickWebPushDispatcher,
  recordFirstPublicationDecision,
} from "#app/features/web-push/post-publication.server";
import { createIdFrom, requireId } from "#app/lib/id";
import { invariant } from "#app/lib/invariant";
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
 */
export async function setPostStatus(postId: string, status: PostStatusValue, userId: string) {
  const now = new Date();
  const notificationDecision = await prisma.$transaction(async (tx) => {
    const post = await tx.post.findUniqueOrThrow({
      where: { id: postId },
      select: { id: true, title: true, status: true, notifyOnPublish: true },
    });

    if (post.status === status) return "not-applicable";

    await tx.post.update({
      where: { id: postId },
      data: { status, ...(status === "published" && { publishedAt: now }) },
    });

    if (status === "draft") {
      await cancelPostNotificationWork(tx, postId, now);

      return "not-applicable";
    }

    return recordFirstPublicationDecision(
      tx,
      { ...post, resolverPath: postNotificationResolverHref(post.id) },
      now,
    );
  });

  if (notificationDecision === "queued") {
    kickWebPushDispatcher({ bypassCooldown: true });
  }

  logger.info({ postId, userId, status }, "post status set");

  return createActionToast({
    action: "update",
    description:
      notificationDecision === "queued"
        ? "Objava je objavljena. Obavijest je zakazana za slanje."
        : status === "published"
          ? "Objava je objavljena."
          : "Objava je sakrivena.",
  });
}

type CreateOrUpdateArgs = {
  formData?: FormData;
  request?: Request;
  authorId: string;
  intent: "create" | "update";
};

export async function parsePostFormData(request: Request): Promise<FormData> {
  return parseFormData(request, {
    maxFileSize: MAX_UPLOAD_BYTES,
  });
}

/**
   Parses the multipart body via `@mjackson/form-data-parser` (which
   correctly streams file parts), validates text fields, pre-processes
   images, then commits the post + image rows in one short transaction.
   On success redirects published posts publicly and drafts to admin preview.
 */
export async function createOrUpdatePostFromForm({
  formData,
  request,
  authorId,
  intent,
}: CreateOrUpdateArgs) {
  const parsedFormData = formData ?? (request ? await parsePostFormData(request) : null);

  invariant(parsedFormData, "Post form data or request is required.");

  // A new post's slug follows its title unless the editor typed one. The
  // server derives it, so the browser's copy (or its absence without
  // JavaScript) never decides the stored slug.
  const slugFollowsTitle = intent === "create" && parsedFormData.get("slugSource") === "title";

  if (slugFollowsTitle) {
    const title = parsedFormData.get("title");

    parsedFormData.set("slug", slugFromTitle(typeof title === "string" ? title : ""));
  }

  const submission = parseWithZod(parsedFormData, { schema: PostFormSchema });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  const {
    title,
    slug,
    type,
    body: rawBody,
    events,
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
  const existingId = intent === "update" ? requireId(parsedFormData.get("id")) : null;

  let processedImages: ProcessedUpload[];
  let imageAltTextUpdates: ImageAltTextUpdate[];
  let videoInputs: ParsedVideo[];

  try {
    imageAltTextUpdates = existingImageAltTextUpdates(parsedFormData);
    processedImages = await processUploadedImages(parsedFormData);
    videoInputs = resolveVideoInputs(parsedFormData);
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
      existingId,
      createId: intent === "create" ? createIdFrom(parsedFormData) : undefined,
      featured,
      featuredUntil,
      intent,
      notifyOnPublish,
      pinned,
      pinnedUntil,
      processedImages,
      projectId,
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

    if (isSlugConflict(error)) {
      logger.warn({ authorId, intent, slug }, "post save rejected because of duplicate slug");

      return data(
        {
          result: submission.reply({
            fieldErrors: { slug: ["Slug je već zauzet. Odaberite drugi."] },
          }),
        },
        { status: 400 },
      );
    }

    throw error;
  }

  const redirectTo =
    savedPost.status === "published"
      ? postHref(savedPost.slug)
      : adminPostPreviewHref(savedPost.id);

  return redirectWithToast(
    redirectTo,
    savedPost.notificationDecision === "queued"
      ? createActionToast({
          action: intent === "create" ? "create" : "update",
          description: "Objava je objavljena. Obavijest je zakazana za slanje.",
        })
      : createActionToast(
          intent === "create"
            ? {
                action: "create",
                description: "Objava je uspješno dodana.",
              }
            : {
                action: "update",
                description: "Objava je uspješno ažurirana.",
              },
        ),
  );
}
