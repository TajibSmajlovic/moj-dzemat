import { href, Link } from "react-router";

import { ExternalLink, Eye, EyeOff, Pencil } from "lucide-react";
import { motion } from "motion/react";

import { BackLink } from "#app/components/ui/back-link";
import { Button } from "#app/components/ui/button";
import { adminUserContext } from "#app/features/auth/auth-context";
import { publicBankAccount } from "#app/features/contact/contact";
import { getCommunityInfo } from "#app/features/contact/contact.server";
import { PostStatusBadge } from "#app/features/posts/admin/components/post-status-badge";
import { PostVisibility } from "#app/features/posts/admin/components/post-visibility";
import { setPostStatus } from "#app/features/posts/admin/post-admin.server";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import { PostDetailArticle } from "#app/features/posts/components/post-detail-article";
import { datesAndSignupsSelect, toPostEventViews } from "#app/features/posts/post-events.server";
import { runningHighlight } from "#app/features/posts/post-highlight";
import {
  adminEventHref,
  adminPostHref,
  adminPostPreviewHref,
  postHref,
} from "#app/features/posts/post-routes";
import { PostProjectPanel } from "#app/features/projects/components/post-project-panel";
import { getPostProject } from "#app/features/projects/public-projects.server";
import { postsThatWouldNotify } from "#app/features/web-push/post-publication.server";
import { requireId } from "#app/lib/id";
import { invariantResponse } from "#app/lib/invariant";
import { sectionReveal, useEntranceMotion } from "#app/lib/motion";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.objave.$id_.pregled";

export function meta({ loaderData }: Route.MetaArgs) {
  return buildNoindexMeta(
    loaderData?.post ? `Pregled: ${loaderData.post.title} · Admin` : "Pregled objave · Admin",
    ROBOTS_NOINDEX_NOFOLLOW,
  );
}

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const id = requireId(params.id);
  const record = await prisma.post.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      body: true,
      type: true,
      status: true,
      publishedAt: true,
      updatedAt: true,
      pinned: true,
      pinnedUntil: true,
      projectId: true,
      notifyOnPublish: true,
      images: {
        orderBy: { position: "asc" },
        select: { id: true, altText: true, width: true, height: true },
      },
      videos: {
        orderBy: { position: "asc" },
        select: { id: true, providerId: true },
      },
      ...datesAndSignupsSelect,
    },
  });

  invariantResponse(record, "Objava nije pronađena.", { status: 404 });

  const { pinned, pinnedUntil, notifyOnPublish, signups: _, ...post } = record;
  const notifying = await postsThatWouldNotify([{ id, notifyOnPublish }]);
  const siteUrl = env().APP_URL;
  const isPublic = post.status === "published";

  return {
    post: {
      ...post,
      pinned: runningHighlight(pinned, pinnedUntil) !== null,
      ...toPostEventViews({ post: record, isPublic, siteUrl }),
    },
    project: await getPostProject(post, publicBankAccount(await getCommunityInfo())),
    siteUrl,
    notifiesOnPublish: notifying.has(id),
  };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const id = requireId(params.id);
  const formData = await request.formData();
  const intent = formData.get("intent");

  invariantResponse(
    intent === PostAdminIntents.Publish || intent === PostAdminIntents.Hide,
    "Nepodržana radnja.",
  );

  const status = intent === PostAdminIntents.Publish ? "published" : "draft";

  return redirectWithToast(adminPostPreviewHref(id), await setPostStatus(id, status, user.id));
}

export default function AdminPostPreview({ loaderData }: Route.ComponentProps) {
  const entrance = useEntranceMotion(sectionReveal);
  const { post, project, siteUrl, notifiesOnPublish } = loaderData;
  const isPublished = post.status === "published";
  const VisibilityIcon = isPublished ? EyeOff : Eye;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6">
        {post.type === "dogadjaj" ? (
          <BackLink to={adminEventHref(post.id)} label="Nazad na događaj" />
        ) : (
          <BackLink to={href("/admin/objave")} label="Nazad na listu" />
        )}
      </div>

      <motion.div
        {...entrance}
        className="border-border bg-card mb-8 rounded-2xl border p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <PostStatusBadge status={post.status} />
              <span className="text-muted-foreground text-xs">Pregled sačuvane verzije</span>
            </div>
            <h2 className="font-display text-foreground truncate text-xl font-semibold">
              {post.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <PostVisibility post={{ ...post, notifiesOnPublish }}>
              <Button
                type="button"
                variant={isPublished ? "outline" : "default"}
                className="min-h-11"
              >
                <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
                {isPublished ? "Sakrij" : "Objavi"}
              </Button>
            </PostVisibility>

            <Button variant="outline" className="min-h-11" asChild>
              <Link to={adminPostHref(post.id)}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Uredi
              </Link>
            </Button>

            {isPublished ? (
              <Button variant="outline" className="min-h-11" asChild>
                <Link to={postHref(post.slug)}>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Javna stranica
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </motion.div>

      <PostDetailArticle post={post} siteUrl={siteUrl} showPinnedBadge />
      {project ? <PostProjectPanel project={project} /> : null}
    </main>
  );
}
