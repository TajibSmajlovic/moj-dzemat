import { href, Link, useNavigate, useNavigation, useSearchParams } from "react-router";

import { Plus } from "lucide-react";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { Button } from "#app/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "#app/components/ui/sheet";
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
  toggleProjectOnHome,
} from "#app/features/projects/admin/project-admin.server";
import { saveFunding } from "#app/features/projects/admin/project-funding.server";
import { ProjectListIntents } from "#app/features/projects/admin/project-intents";
import { adminProjectHref, AMOUNT_PARAM } from "#app/features/projects/project-routes";
import { requireId } from "#app/lib/id";
import {
  assertUnreachable,
  isSubmittingIntent,
  parseIntent,
  useSubmittingRowId,
} from "#app/lib/intent";
import { createActionToast, type ToastAction } from "#app/lib/toast";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.projekti._index";

export async function loader({ context }: Route.LoaderArgs) {
  context.get(adminUserContext);

  return { projects: await getAdminProjects() };
}

const done = (action: ToastAction, description: string) => ({
  ok: true,
  toast: createActionToast({ action, description }),
});

export async function action({ request, context }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, ProjectListIntents);
  const id = requireId(formData.get("id"));

  switch (intent) {
    case ProjectListIntents.Publish: {
      if ((await publishProject(id, user.id)) === "published") {
        return done("update", "Projekat je objavljen.");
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

      return done("update", "Projekat je sakriven. Povezane objave su ostale objavljene.");
    }
    case ProjectListIntents.ToggleHome: {
      return done(
        "feature",
        (await toggleProjectOnHome(id, user.id))
          ? "Projekat se prikazuje na početnoj stranici kad je objavljen."
          : "Projekat je uklonjen s početne stranice.",
      );
    }
    case ProjectListIntents.Delete: {
      if ((await deleteProject(id, user.id)) === "deleted") {
        return done("delete", "Projekat je obrisan. Povezane objave su ostale.");
      }

      return redirectWithToast(
        href("/admin/projekti"),
        createActionToast({
          action: "error",
          description: "Projekat s potvrđenim iznosom ne može se obrisati. Možete ga sakriti.",
        }),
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
  const deletingId = useSubmittingRowId(navigation, ProjectListIntents.Delete);
  const amountProject = projects.find(({ id }) => id === searchParams.get(AMOUNT_PARAM));
  const closeSheet = () => void navigate(href("/admin/projekti"), { preventScrollReset: true });

  useActionToast(actionData);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <AdminPageHeader
        title="Projekti"
        description="Stalne stranice džematskih projekata s novostima, fazama i prikupljanjem."
        actions={
          <Button asChild size="lg" className="gap-2 rounded-xl shadow-lg">
            <Link to={href("/admin/projekti/novi")}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              Novi projekat
            </Link>
          </Button>
        }
      />

      <ProjectsAdminList
        projects={projects}
        deletingId={deletingId}
        newPostHref={(projectId) => adminNewPostHref({ type: "obavijest", projectId })}
      />

      <Sheet
        open={amountProject !== undefined}
        onOpenChange={(open) => {
          if (!open) closeSheet();
        }}
      >
        <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-border border-b pr-14">
            <SheetTitle className="font-display text-lg">Novi iznos</SheetTitle>
            <SheetDescription className="wrap-anywhere">{amountProject?.name}</SheetDescription>
          </SheetHeader>
          {amountProject ? (
            <AmountForm
              key={amountProject.funding?.id}
              projectId={amountProject.id}
              current={amountProject.funding}
              lastResult={actionData && "result" in actionData ? actionData.result : null}
              stale={
                actionData !== undefined && "kind" in actionData && actionData.kind === "stale"
              }
              submitting={isSubmittingIntent(navigation, ProjectListIntents.SaveAmount)}
              onCancel={closeSheet}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </main>
  );
}
