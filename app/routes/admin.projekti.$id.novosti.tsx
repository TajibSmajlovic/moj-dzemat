import { Link } from "react-router";

import { HandHeart, Newspaper } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { useActionToast, withActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { adminNewPostHref, adminPostHref } from "#app/features/posts/post-routes";
import { POST_TYPE_LABEL } from "#app/features/posts/post-type";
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
import { createActionToast } from "#app/lib/toast";

import type { Route } from "./+types/admin.projekti.$id.novosti";

export async function loader({ context, params, url }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const query = url.searchParams.get(POST_SEARCH_PARAM)?.trim() ?? "";
  const [linked, found] = await Promise.all([
    getLinkedPosts(params.id),
    findPostsToLink(params.id, query),
  ]);

  return { query, linked, found };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, ProjectPostIntents);
  const postId = requireId(formData.get("id"));

  switch (intent) {
    case ProjectPostIntents.Link: {
      await linkPost(postId, params.id, user.id);

      return {
        ok: true,
        toast: createActionToast({
          action: "update",
          description: "Objava je povezana. Obavijest se ne šalje ponovo.",
        }),
      };
    }
    case ProjectPostIntents.Unlink: {
      await unlinkPost(postId, params.id, user.id);

      return {
        ok: true,
        toast: createActionToast({
          action: "update",
          description: "Veza je uklonjena. Objava je ostala objavljena.",
        }),
      };
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

type PostSummary = Route.ComponentProps["loaderData"]["found"][number] | Linked;
type Linked = Route.ComponentProps["loaderData"]["linked"][number];

function listed(post: PostSummary) {
  return {
    id: post.id,
    title: post.title,
    typeLabel: POST_TYPE_LABEL[post.type],
    isPublished: post.status === "published",
    publishedAt: post.publishedAt,
    editHref: adminPostHref(post.id),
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
  const { query, linked, found } = loaderData;

  useActionToast(actionData);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2">
        <Button asChild className="min-h-11 gap-2">
          <Link to={adminNewPostHref({ type: "obavijest", projectId: params.id })}>
            <Newspaper className="h-4 w-4" aria-hidden="true" />
            Dodaj novost
          </Link>
        </Button>
        <Button asChild variant="outline" className="min-h-11 gap-2">
          <Link to={adminNewPostHref({ type: "sergija", projectId: params.id })}>
            <HandHeart className="h-4 w-4" aria-hidden="true" />
            Dodaj sergiju
          </Link>
        </Button>
      </div>

      <LinkedPosts
        posts={linked.map((post) => ({ ...listed(post), hasTypedAccount: post.hasTypedAccount }))}
      />

      <PostSearch
        key={query}
        action={adminProjectPostsHref(params.id)}
        query={query}
        results={found.map((post) => ({
          ...listed(post),
          otherProject: post.project?.name ?? null,
        }))}
      />
    </div>
  );
}
