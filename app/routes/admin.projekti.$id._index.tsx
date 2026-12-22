import { data, href, useNavigation } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { adminUserContext } from "#app/features/auth/auth-context";
import { ProjectForm } from "#app/features/projects/admin/components/project-form";
import { updateProject } from "#app/features/projects/admin/project-admin.server";
import { adminProjectHref } from "#app/features/projects/project-routes";
import { projectBasicsSchema } from "#app/features/projects/project-schema";
import { invariantResponse } from "#app/lib/invariant";
import { createActionToast } from "#app/lib/toast";
import { prisma } from "#app/server/db.server";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.projekti.$id._index";

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const project = await prisma.project.findUnique({
    where: { id: params.id },
    select: {
      name: true,
      slug: true,
      summary: true,
      body: true,
      status: true,
      startsOn: true,
      plannedEndOn: true,
      visibility: true,
      updatedAt: true,
    },
  });

  invariantResponse(project, "Projekat nije pronađen.", { status: 404 });

  return { project };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const saved = await prisma.project.findUnique({
    where: { id: params.id },
    select: { visibility: true },
  });

  invariantResponse(saved, "Projekat nije pronađen.", { status: 404 });

  const publish = saved.visibility === "draft" && formData.get("publish") === "on";
  const submission = parseWithZod(formData, {
    schema: projectBasicsSchema({ complete: publish || saved.visibility !== "draft" }),
  });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  await updateProject(params.id, { values: submission.value, publish, userId: user.id });

  return redirectWithToast(
    adminProjectHref(params.id),
    createActionToast({
      action: "update",
      description: publish ? "Projekat je objavljen." : "Izmjene su sačuvane.",
    }),
  );
}

export default function AdminProjectBasics({ actionData, loaderData }: Route.ComponentProps) {
  const { project } = loaderData;
  const navigation = useNavigation();

  return (
    <AdminPanel>
      <ProjectForm
        key={project.updatedAt.getTime()}
        project={project}
        lastResult={actionData?.result ?? null}
        submitting={navigation.state === "submitting"}
        cancelTo={href("/admin/projekti")}
      />
    </AdminPanel>
  );
}
