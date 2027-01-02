import { useState } from "react";
import { href, Link, useNavigation } from "react-router";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { AdminPanel } from "#app/components/admin/admin-panel";
import { Button } from "#app/components/ui/button";
import { adminUserContext } from "#app/features/auth/auth-context";
import { publicBankAccount } from "#app/features/contact/contact";
import { getCommunityInfo } from "#app/features/contact/contact.server";
import { PostForm } from "#app/features/posts/admin/components/post-form";
import { PostTypePicker } from "#app/features/posts/admin/components/post-type-picker";
import {
  createOrUpdatePostFromForm,
  parsePostFormData,
} from "#app/features/posts/admin/post-admin.server";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import { POST_TEMPLATES } from "#app/features/posts/admin/post-templates";
import {
  adminEventsHref,
  adminNewPostHref,
  adminPostsPageHref,
  POST_PROJECT_PARAM,
  POST_TYPE_PARAM,
} from "#app/features/posts/post-routes";
import { isPostType, type PostTypeValue } from "#app/features/posts/post-type";
import { getProjectOptions } from "#app/features/projects/admin/project-posts.server";
import { remindersEnabled } from "#app/features/web-push/reminder-clock.server";
import { isSubmittingIntent } from "#app/lib/intent";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { env } from "#app/server/env.server";

import type { Route } from "./+types/admin.objave.nova";

export function meta({ loaderData }: Route.MetaArgs) {
  const heading = loaderData?.type ? POST_TEMPLATES[loaderData.type].heading : "Nova objava";

  return buildNoindexMeta(`${heading} · Admin`, ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const user = context.get(adminUserContext);

  const { searchParams } = new URL(request.url);
  const requestedType = searchParams.get(POST_TYPE_PARAM);
  const [info, projects] = await Promise.all([
    getCommunityInfo(),
    user.permissions.includes("projects") ? getProjectOptions() : [],
  ]);
  const project = projects.find(({ id }) => id === searchParams.get(POST_PROJECT_PARAM));

  return {
    createId: crypto.randomUUID(),
    type: isPostType(requestedType) ? requestedType : null,
    projectId: project?.id ?? null,
    projects,
    canScheduleReminders: remindersEnabled(),
    templateContext: {
      // Loaded for every type: the editor may switch to `sergija` inside the form.
      bankDetails: publicBankAccount(info),
      webPushEnabled: env().WEB_PUSH_ENABLED,
    },
  };
}

export async function action({ request, context }: Route.ActionArgs) {
  const user = context.get(adminUserContext);

  const formData = await parsePostFormData(request);
  const intent = formData.get("intent");

  invariantResponse(intent === PostAdminIntents.Create, "Nepodržana radnja.");

  return createOrUpdatePostFromForm({
    formData,
    authorId: user.id,
    canLinkProjects: user.permissions.includes("projects"),
    intent: "create",
  });
}

export default function AdminNewPost({ actionData, loaderData }: Route.ComponentProps) {
  if (!loaderData.type) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <AdminPageHeader
          className="mb-6"
          backTo={href("/admin/objave")}
          backLabel="Nazad na listu"
          title="Nova objava"
          description="Odaberite vrstu. Forma počinje od njenog šablona, a sve možete promijeniti prije nego što sačuvate."
        />
        <PostTypePicker
          typeHref={(type) => adminNewPostHref({ type, projectId: loaderData.projectId })}
        />
      </main>
    );
  }

  return (
    <NewPostForm
      // A different type from the picker starts a fresh form.
      key={loaderData.type}
      type={loaderData.type}
      loaderData={loaderData}
      lastResult={actionData && "result" in actionData ? actionData.result : null}
    />
  );
}

function NewPostForm({
  type,
  loaderData: { createId, projectId, projects, canScheduleReminders, templateContext },
  lastResult,
}: {
  type: PostTypeValue;
  loaderData: Route.ComponentProps["loaderData"];
  lastResult: Parameters<typeof PostForm>[0]["lastResult"];
}) {
  const navigation = useNavigation();
  const submitting = isSubmittingIntent(navigation, PostAdminIntents.Create);
  const [currentType, setCurrentType] = useState(type);
  const template = POST_TEMPLATES[currentType];
  const isEvent = currentType === "dogadjaj";
  const listHref = isEvent ? adminEventsHref() : adminPostsPageHref(1);

  return (
    <main className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
      <AdminPageHeader
        className="mb-6"
        backTo={listHref}
        backLabel={isEvent ? "Događaji" : "Nazad na listu"}
        title={template.heading}
        backAction={
          <Button variant="outline" size="sm" asChild>
            <Link to={adminNewPostHref({ projectId })}>Promijeni vrstu</Link>
          </Button>
        }
        description={
          isEvent
            ? "Prvo kada i gdje, pa sve ostalo."
            : "Polja su popunjena po šablonu ove vrste. Sve možete promijeniti prije nego što sačuvate."
        }
      />

      <AdminPanel>
        <PostForm
          newPost={{ createId, type, templateContext, projectId }}
          projects={projects}
          onTypeChange={setCurrentType}
          lastResult={lastResult}
          submitting={submitting}
          cancelTo={listHref}
          webPushEnabled={templateContext.webPushEnabled}
          canScheduleReminders={canScheduleReminders}
        />
      </AdminPanel>
    </main>
  );
}
