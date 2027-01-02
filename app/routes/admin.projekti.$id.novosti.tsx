import { useNavigate } from "react-router";

import { EditorDialog } from "#app/components/admin/editor-dialog";
import { useActionToast, withActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { PostTypeBadge } from "#app/features/posts/components/post-type-badge";
import {
  adminNewPostHref,
  adminPostHref,
  postHref,
  postImageHref,
} from "#app/features/posts/post-routes";
import {
  LinkedPosts,
  POST_SEARCH_PARAM,
  PostSearch,
} from "#app/features/projects/admin/components/project-posts-editor";
import { ProjectPostIntents } from "#app/features/projects/admin/project-intents";
import {
  findPostsToLink,
  getLinkedPosts,
  linkPost,
  unlinkPost,
} from "#app/features/projects/admin/project-posts.server";
import { adminProjectPostsHref } from "#app/features/projects/project-routes";
import { requireId } from "#app/lib/id";
import { assertUnreachable, parseIntent } from "#app/lib/intent";
import { toastResult } from "#app/lib/toast";

import type { Route } from "./+types/admin.projekti.$id.novosti";

export async function loader({ context, params, url }: Route.LoaderArgs) {
  const canEditPosts = context.get(adminUserContext).permissions.includes("content");

  // Absent while the list of posts to link is closed.
  const query = url.searchParams.get(POST_SEARCH_PARAM);
  const [linked, found] = await Promise.all([
    getLinkedPosts(params.id, canEditPosts),
    query === null ? [] : findPostsToLink(params.id, query, canEditPosts),
  ]);

  return { query, linked, found, canEditPosts };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, ProjectPostIntents);
  const postId = requireId(formData.get("id"));

  switch (intent) {
    case ProjectPostIntents.Link: {
      await linkPost(postId, params.id, user.id, user.permissions.includes("content"));

      return toastResult({
        action: "update",
        description: "Objava je povezana s projektom. Obavijest se ne šalje.",
      });
    }
    case ProjectPostIntents.Unlink: {
      await unlinkPost(postId, params.id, user.id, user.permissions.includes("content"));

      return toastResult({
        action: "update",
        description: "Veza je uklonjena. Objava nije obrisana.",
      });
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

type PostSummary = Route.ComponentProps["loaderData"]["found"][number] | Linked;
type Linked = Route.ComponentProps["loaderData"]["linked"][number];

function listed(post: PostSummary, canEditPosts: boolean) {
  const [photo] = post.images;

  return {
    id: post.id,
    title: post.title,
    typeBadge: <PostTypeBadge type={post.type} className="px-2 py-0.5 text-xs" />,
    thumbnailSrc: photo ? postImageHref(photo.id) : null,
    isPublished: post.status === "published",
    publishedAt: post.publishedAt,
    postHref: canEditPosts ? adminPostHref(post.id) : postHref(post.slug),
  };
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  return withActionToast(serverAction());
}

export default function AdminProjectPosts({
  actionData,
  loaderData,
  params,
}: Route.ComponentProps) {
  const { query, linked, found, canEditPosts } = loaderData;
  const navigate = useNavigate();
  const pageHref = adminProjectPostsHref(params.id);

  useActionToast(actionData);

  return (
    <>
      <LinkedPosts
        posts={linked.map((post) => ({
          ...listed(post, canEditPosts),
          hasTypedAccount: post.hasTypedAccount,
          isAppeal: post.type === "sergija",
        }))}
        newPostHref={canEditPosts ? adminNewPostHref({ projectId: params.id }) : null}
        linkHref={`${pageHref}?${POST_SEARCH_PARAM}=`}
      />

      <EditorDialog
        open={query !== null}
        onClose={() => void navigate(pageHref, { preventScrollReset: true })}
        title="Poveži postojeću objavu"
      >
        <PostSearch
          action={pageHref}
          query={query ?? ""}
          results={found.map((post) => ({
            ...listed(post, canEditPosts),
            otherProject: post.project?.name ?? null,
          }))}
        />
      </EditorDialog>
    </>
  );
}
