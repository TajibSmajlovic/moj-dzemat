import { data, href, useNavigation } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { AdminPanel } from "#app/components/admin/admin-panel";
import { adminUserContext } from "#app/features/auth/auth-context";
import { ProjectForm } from "#app/features/projects/admin/components/project-form";
import { createProject } from "#app/features/projects/admin/project-admin.server";
import { adminProjectHref } from "#app/features/projects/project-routes";
import { projectBasicsSchema } from "#app/features/projects/project-schema";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { createActionToast } from "#app/lib/toast";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.projekti.novi";

export function meta() {
  return buildNoindexMeta("Novi projekat · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export function loader({ context }: Route.LoaderArgs) {
  context.get(adminUserContext);

  return null;
}

export async function action({ request, context }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const publish = formData.get("publish") === "on";
  const submission = parseWithZod(formData, { schema: projectBasicsSchema({ complete: publish }) });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  const project = await createProject({ values: submission.value, publish, userId: user.id });

  return redirectWithToast(
    adminProjectHref(project.id),
    createActionToast({
      action: "create",
      description: publish
        ? "Projekat je objavljen. Sada dodajte faze, fotografije i način uplate."
        : "Nacrt je sačuvan. Sada možete dodati faze, fotografije i način uplate.",
    }),
  );
}

export default function AdminNewProject({ actionData }: Route.ComponentProps) {
  const navigation = useNavigation();

  return (
    <main className="mx-auto max-w-4xl px-3 py-6 sm:px-4 sm:py-8">
      <AdminPageHeader
        className="mb-6"
        backTo={href("/admin/projekti")}
        backLabel="Nazad na projekte"
        title="Novi projekat"
        description="Za nacrt je dovoljan naziv. Ostalo možete dopuniti kasnije."
      />
      <AdminPanel>
        <ProjectForm
          lastResult={actionData?.result ?? null}
          submitting={navigation.state === "submitting"}
          cancelTo={href("/admin/projekti")}
        />
      </AdminPanel>
    </main>
  );
}
