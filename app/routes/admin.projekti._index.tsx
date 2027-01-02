import { href, Link, useNavigate, useNavigation, useSearchParams } from "react-router";

import { Plus } from "lucide-react";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { EditorDialog } from "#app/components/admin/editor-dialog";
import { Button } from "#app/components/ui/button";
import { useActionToast, withActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { adminNewPostHref } from "#app/features/posts/post-routes";
import { AmountForm } from "#app/features/projects/admin/components/amount-form";
import { ProjectsAdminList } from "#app/features/projects/admin/components/projects-admin-list";
import {
  deleteProject,
  getAdminProjects,
  hideProject,
  publishProject,
  setProjectOnHome,
  setProjectStatus,
} from "#app/features/projects/admin/project-admin.server";
import { saveFunding } from "#app/features/projects/admin/project-funding.server";
import { ProjectListIntents } from "#app/features/projects/admin/project-intents";
import { adminProjectHref, AMOUNT_PARAM } from "#app/features/projects/project-routes";
import { ProjectStatusSchema } from "#app/features/projects/project-schema";
import { PROJECT_STATUS_LABEL } from "#app/features/projects/project-status";
import { HOME_PROJECT_LIMIT } from "#app/features/projects/public-projects.server";
import { requireId } from "#app/lib/id";
import { assertUnreachable, isSubmittingIntent, parseIntent } from "#app/lib/intent";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { createActionToast, toastResult } from "#app/lib/toast";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.projekti._index";

export function meta() {
  return buildNoindexMeta("Projekti · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context }: Route.LoaderArgs) {
  const canEditPosts = context.get(adminUserContext).permissions.includes("content");

  return { canEditPosts, projects: await getAdminProjects() };
}

export async function action({ request, context }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, ProjectListIntents);
  const id = requireId(formData.get("id"));

  switch (intent) {
    case ProjectListIntents.Publish: {
      if ((await publishProject(id, user.id)) === "published") {
        return toastResult({ action: "update", description: "Projekat je objavljen." });
      }

      return redirectWithToast(
        adminProjectHref(id),
        createActionToast({
          action: "error",
          description: "Prije objavljivanja unesite kratak opis i opis projekta.",
        }),
      );
    }
    case ProjectListIntents.Hide: {
      await hideProject(id, user.id);

      return toastResult({
        action: "update",
        description: "Projekat je sakriven. Povezane objave su ostale objavljene.",
      });
    }
    case ProjectListIntents.SetStatus: {
      const status = ProjectStatusSchema.safeParse(formData.get("status"));

      invariantResponse(status.success, "Nepoznat status radova.", { status: 400 });
      await setProjectStatus(id, status.data, user.id);

      return toastResult({
        action: "update",
        description: `Status radova: ${PROJECT_STATUS_LABEL[status.data]}.`,
      });
    }
    case ProjectListIntents.ShowOnHome: {
      await setProjectOnHome(id, true, user.id);

      return toastResult({
        action: "feature",
        description: `Projekat je odabran za početnu stranicu, koja prikazuje najviše ${HOME_PROJECT_LIMIT} objavljena projekta.`,
      });
    }
    case ProjectListIntents.RemoveFromHome: {
      await setProjectOnHome(id, false, user.id);

      return toastResult({
        action: "feature",
        description: "Projekat je uklonjen s početne stranice.",
      });
    }
    case ProjectListIntents.Delete: {
      const isDeleted = (await deleteProject(id, user.id)) === "deleted";

      // The form is on the project's own page, and the editor leaves it either way.
      return redirectWithToast(
        href("/admin/projekti"),
        createActionToast(
          isDeleted
            ? { action: "delete", description: "Projekat je obrisan. Povezane objave su ostale." }
            : {
                action: "error",
                description:
                  "Projekat s potvrđenim iznosom ne može se obrisati. Možete ga sakriti.",
              },
        ),
      );
    }
    case ProjectListIntents.SaveAmount: {
      const result = await saveFunding(id, formData, user.id);

      return result.kind === "saved"
        ? redirectWithToast(
            href("/admin/projekti"),
            createActionToast({ action: "update", description: "Stanje je potvrđeno." }),
          )
        : result;
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  return withActionToast(serverAction());
}

export default function AdminProjects({ actionData, loaderData }: Route.ComponentProps) {
  const { projects } = loaderData;
  const navigation = useNavigation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const amountProject = projects.find(({ id }) => id === searchParams.get(AMOUNT_PARAM));
  const closeDialog = () => void navigate(href("/admin/projekti"), { preventScrollReset: true });

  useActionToast(actionData);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <AdminPageHeader
        title="Projekti"
        description="Stalne stranice džematskih projekata s novostima, fazama i prikupljanjem."
        actions={
          // Without projects the empty list offers the same step.
          projects.length > 0 ? (
            <Button asChild className="min-h-11">
              <Link to={href("/admin/projekti/novi")}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Novi projekat
              </Link>
            </Button>
          ) : null
        }
      />

      <ProjectsAdminList
        projects={projects}
        newPostHref={(projectId) =>
          loaderData.canEditPosts ? adminNewPostHref({ type: "obavijest", projectId }) : null
        }
      />

      <EditorDialog
        open={amountProject !== undefined}
        onClose={closeDialog}
        title="Novi iznos"
        description={amountProject?.name}
      >
        {amountProject ? (
          <AmountForm
            key={amountProject.funding?.id}
            projectId={amountProject.id}
            current={amountProject.funding}
            lastResult={actionData && "result" in actionData ? actionData.result : null}
            stale={actionData !== undefined && "kind" in actionData && actionData.kind === "stale"}
            submitting={isSubmittingIntent(navigation, ProjectListIntents.SaveAmount)}
            onCancel={closeDialog}
          />
        ) : null}
      </EditorDialog>
    </main>
  );
}
