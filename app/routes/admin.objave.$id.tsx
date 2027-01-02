import { href, useNavigation } from "react-router";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { AdminPanel } from "#app/components/admin/admin-panel";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { withActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { PostForm } from "#app/features/posts/admin/components/post-form";
import {
  createOrUpdatePostFromForm,
  parsePostFormData,
} from "#app/features/posts/admin/post-admin.server";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import { adminPostEventSelect, toAdminPostEvents } from "#app/features/posts/post-events.server";
import { withRunningHighlights } from "#app/features/posts/post-highlight";
import { adminEventHref } from "#app/features/posts/post-routes";
import { totalPeople } from "#app/features/posts/signups/signup-state.server";
import { getProjectOptions } from "#app/features/projects/admin/project-posts.server";
import { remindersEnabled } from "#app/features/web-push/reminder-clock.server";
import { dateToYmd } from "#app/lib/date";
import { requireId } from "#app/lib/id";
import { assertUnreachable, parseIntent, isSubmittingIntent } from "#app/lib/intent";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { toastResult } from "#app/lib/toast";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";
import { logger } from "#app/server/logger.server";

import type { Route } from "./+types/admin.objave.$id";

const POST_FORM_SELECT = {
  id: true,
  title: true,
  slug: true,
  type: true,
  body: true,
  status: true,
  createdAt: true,
  featured: true,
  featuredUntil: true,
  pinned: true,
  pinnedUntil: true,
  notifyOnPublish: true,
  projectId: true,
  images: {
    orderBy: { position: "asc" as const },
    select: { id: true, altText: true },
  },
  videos: {
    orderBy: { position: "asc" as const },
    select: { id: true, url: true, providerId: true },
  },
  events: { select: adminPostEventSelect },
  signups: { select: { lastDay: true, entries: { select: { people: true } } } },
} as const;

const SUPPORTED_INTENTS = {
  Update: PostAdminIntents.Update,
  DeleteImage: PostAdminIntents.DeleteImage,
} as const;

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData?.post) {
    return buildNoindexMeta("Objava · Admin", ROBOTS_NOINDEX_NOFOLLOW);
  }

  return buildNoindexMeta(`Uredi '${loaderData.post.title}' · Admin`, ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context, params }: Route.LoaderArgs) {
  const user = context.get(adminUserContext);

  const id = requireId(params.id);
  const [post, notification, projects] = await Promise.all([
    prisma.post.findUnique({ where: { id }, select: POST_FORM_SELECT }),
    prisma.pushNotification.findFirst({
      where: { source: "post", sourceId: id },
      select: { id: true },
    }),
    user.permissions.includes("projects") ? getProjectOptions() : [],
  ]);

  invariantResponse(post, "Objava nije pronađena.", { status: 404 });

  return {
    post: {
      ...withRunningHighlights(post),
      projectId: user.permissions.includes("projects") ? post.projectId : null,
      events: toAdminPostEvents(post.events),
      signups: post.signups && {
        lastDay: dateToYmd(post.signups.lastDay),
        people: totalPeople(post.signups.entries),
      },
    },
    projects,
    webPushEnabled: env().WEB_PUSH_ENABLED,
    canScheduleReminders: remindersEnabled(),
    notificationDecisionRecorded: notification !== null,
  };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const routePostId = requireId(params.id);

  const formData = await parsePostFormData(request);
  const intent = parseIntent(formData, SUPPORTED_INTENTS);

  switch (intent) {
    case SUPPORTED_INTENTS.DeleteImage: {
      const postId = requireId(formData.get("id"));

      invariantResponse(postId === routePostId, "Neispravan zahtjev.");

      const imageId = requireId(formData.get("imageId"));
      const result = await prisma.postImage.deleteMany({
        where: { id: imageId, postId },
      });

      if (result.count > 0) {
        logger.info({ imageId, postId, userId: user.id }, "post image deleted");
      }

      return toastResult({ action: "delete", description: "Slika obrisana." });
    }
    case SUPPORTED_INTENTS.Update: {
      const bodyPostId = requireId(formData.get("id"));

      invariantResponse(bodyPostId === routePostId, "Neispravan zahtjev.");

      return createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        canLinkProjects: user.permissions.includes("projects"),
        intent: "update",
      });
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  return withActionToast(serverAction());
}

export default function AdminEditPost({ actionData, loaderData }: Route.ComponentProps) {
  const { post } = loaderData;
  const navigation = useNavigation();
  const submitting = isSubmittingIntent(navigation, PostAdminIntents.Update);
  const isEvent = post.type === "dogadjaj";
  const backTo = isEvent ? adminEventHref(post.id) : href("/admin/objave");

  return (
    <main className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
      <AdminPageHeader
        className="mb-6"
        backTo={backTo}
        backLabel={isEvent ? "Nazad na događaj" : "Nazad na listu"}
        title={isEvent ? "Uredi događaj" : "Uredi objavu"}
        description={
          isEvent
            ? post.title
            : `Uređujete '${post.title}'. Sačuvajte izmjene, pregledajte objavu ili je objavite kada bude spremna.`
        }
      />

      <AdminPanel>
        <PostForm
          post={post}
          projects={loaderData.projects}
          lastResult={actionData && "result" in actionData ? actionData.result : null}
          submitting={submitting}
          cancelTo={backTo}
          webPushEnabled={loaderData.webPushEnabled}
          canScheduleReminders={loaderData.canScheduleReminders}
          notificationDecisionRecorded={loaderData.notificationDecisionRecorded}
        />
      </AdminPanel>
    </main>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <SegmentErrorBoundary
      error={error}
      tone="admin"
      backTo={href("/admin/objave")}
      backLabel="Nazad na listu objava"
    />
  );
}
