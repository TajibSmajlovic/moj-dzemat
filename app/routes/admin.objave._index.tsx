import { data, href, Link, redirect, useNavigation } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";
import { Plus } from "lucide-react";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { Button } from "#app/components/ui/button";
import { useActionToast, withActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { getAdminPostListPage } from "#app/features/posts/admin/admin-post-list.server";
import { PostsAdminTable } from "#app/features/posts/admin/components/posts-admin-table";
import { setPostStatus } from "#app/features/posts/admin/post-admin.server";
import { PostAdminIntents, type PostAdminIntent } from "#app/features/posts/admin/post-intents";
import {
  highlightPeriod,
  type Highlight,
  type HighlightKind,
} from "#app/features/posts/post-highlight";
import { highlightColumns } from "#app/features/posts/post-highlight.server";
import { adminPostsPageHref } from "#app/features/posts/post-routes";
import { HighlightFormSchema } from "#app/features/posts/post-schema";
import { cancelPostNotificationWork } from "#app/features/web-push/post-publication.server";
import { requireId } from "#app/lib/id";
import { assertUnreachable, parseIntent, useSubmittingRowId } from "#app/lib/intent";
import { parsePageParam } from "#app/lib/pagination";
import { toastResult } from "#app/lib/toast";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";

import type { Route } from "./+types/admin.objave._index";

export async function loader({ context, url }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const page = parsePageParam(url.searchParams.get("page"));
  const { posts, pagination } = await getAdminPostListPage({ page });

  if (pagination.totalPages > 0 && page > pagination.totalPages) {
    return redirect(adminPostsPageHref(pagination.totalPages));
  }

  return { posts, pagination };
}

export async function action({ request, context }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, PostAdminIntents);

  switch (intent) {
    case PostAdminIntents.Delete: {
      return handleDelete(formData, user.id);
    }
    case PostAdminIntents.Feature: {
      return handleHighlight(formData, user.id, "featured");
    }
    case PostAdminIntents.Pin: {
      return handleHighlight(formData, user.id, "pinned");
    }
    case PostAdminIntents.Unfeature: {
      return handleRemoveHighlight(formData, user.id, "featured");
    }
    case PostAdminIntents.Unpin: {
      return handleRemoveHighlight(formData, user.id, "pinned");
    }
    case PostAdminIntents.Publish: {
      const id = requireId(formData.get("id"));

      return { ok: true, toast: await setPostStatus(id, "published", user.id) };
    }
    case PostAdminIntents.Hide: {
      const id = requireId(formData.get("id"));

      return { ok: true, toast: await setPostStatus(id, "draft", user.id) };
    }
    case PostAdminIntents.Create:
    case PostAdminIntents.Update:
    case PostAdminIntents.DeleteImage: {
      // These intents belong to the create/edit routes, not the list.
      throw new Response("Nepodržana radnja.", { status: 400 });
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

async function handleDelete(formData: FormData, userId: string) {
  const id = requireId(formData.get("id"));

  const post = await prisma.post.findUnique({
    where: { id },
    select: { title: true, slug: true, type: true },
  });

  await prisma.$transaction(async (tx) => {
    await cancelPostNotificationWork(tx, id, new Date());
    await tx.post.deleteMany({ where: { id } });
  });

  logger.info({ postId: id, userId, slug: post?.slug, type: post?.type }, "post deleted");

  return toastResult({
    action: "delete",
    // Another editor can delete the post first, and then its title is gone.
    description: post ? `Objava "${post.title}" obrisana.` : "Objava je obrisana.",
  });
}

const HIGHLIGHT_TOAST = {
  featured: { action: "feature", on: "Objava je istaknuta", off: "Uklonjeno iz istaknutih." },
  pinned: { action: "pin", on: "Objava je na vrhu", off: "Objava više nije na vrhu." },
} as const;

/** Someone else deleted it. The list is read again, so the row disappears. */
const POST_GONE = { action: "error", description: "Objava više ne postoji." } as const;

async function handleHighlight(formData: FormData, userId: string, kind: HighlightKind) {
  const id = requireId(formData.get("id"));
  const submission = parseWithZod(formData, { schema: HighlightFormSchema });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  const highlight: Highlight = submission.value;

  const { count } = await prisma.post.updateMany({
    where: { id },
    data: highlightColumns(kind, highlight),
  });

  if (count === 0) return toastResult(POST_GONE);

  logger.info({ postId: id, userId, kind, lastDay: highlight.lastDay }, "post highlighted");

  const { action, on } = HIGHLIGHT_TOAST[kind];

  return toastResult({ action, description: `${on} ${highlightPeriod(highlight)}.` });
}

async function handleRemoveHighlight(formData: FormData, userId: string, kind: HighlightKind) {
  const id = requireId(formData.get("id"));

  const { count } = await prisma.post.updateMany({
    where: { id },
    data: highlightColumns(kind, null),
  });

  if (count === 0) return toastResult(POST_GONE);

  logger.info({ postId: id, userId, kind }, "post highlight removed");

  const { action, off } = HIGHLIGHT_TOAST[kind];

  return toastResult({ action, description: off });
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  return withActionToast(serverAction());
}

export default function AdminPostsList({ actionData, loaderData }: Route.ComponentProps) {
  const { posts, pagination } = loaderData;
  const navigation = useNavigation();

  useActionToast(actionData);

  const deletingId = useSubmittingRowId<PostAdminIntent>(navigation, PostAdminIntents.Delete);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <AdminPageHeader
        title="Objave"
        description="Objave na vrhu prikazuju se prve. Istaknute objave prikazuju se u glavnom dijelu početne stranice."
        actions={
          // Without posts the empty list offers the same step.
          posts.length > 0 ? (
            <Button type="button" size="lg" className="gap-2 rounded-xl shadow-lg" asChild>
              <Link to={href("/admin/objave/nova")}>
                <Plus className="h-5 w-5" aria-hidden="true" />
                Nova objava
              </Link>
            </Button>
          ) : null
        }
      />

      <PostsAdminTable
        posts={posts}
        pagination={pagination}
        deletingId={deletingId}
        getPageHref={adminPostsPageHref}
      />
    </main>
  );
}
