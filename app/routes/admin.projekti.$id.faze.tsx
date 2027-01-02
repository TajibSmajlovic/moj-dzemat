import { data, useNavigate, useNavigation, useSearchParams } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";

import { EditorDialog } from "#app/components/admin/editor-dialog";
import { useActionToast, withActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { PhaseForm, PhasesEditor } from "#app/features/projects/admin/components/phases-editor";
import { PhaseIntents } from "#app/features/projects/admin/project-intents";
import {
  advancePhase,
  deletePhase,
  getProjectPhases,
  reorderPhases,
  savePhase,
} from "#app/features/projects/admin/project-phases.server";
import { adminProjectPhasesHref } from "#app/features/projects/project-routes";
import { ProjectPhaseSchema } from "#app/features/projects/project-schema";
import { requireId } from "#app/lib/id";
import { assertUnreachable, isSubmittingIntent, parseIntent } from "#app/lib/intent";
import { createActionToast, toastResult } from "#app/lib/toast";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.projekti.$id.faze";

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  return { phases: await getProjectPhases(params.id) };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, PhaseIntents);

  switch (intent) {
    case PhaseIntents.Save: {
      const submission = parseWithZod(formData, { schema: ProjectPhaseSchema });

      if (submission.status !== "success") {
        return data({ result: submission.reply() }, { status: 400 });
      }

      const id = formData.get("id");
      const phaseId = typeof id === "string" ? id : null;
      const result = await savePhase(params.id, phaseId, submission.value, user.id);

      return redirectWithToast(
        adminProjectPhasesHref(params.id),
        createActionToast({
          action: "update",
          description:
            phaseId && result === "added"
              ? "Drugi urednik je u međuvremenu obrisao ovu fazu, pa je sačuvana kao nova."
              : "Faza je sačuvana.",
        }),
      );
    }
    case PhaseIntents.Start: {
      await advancePhase(params.id, requireId(formData.get("id")), "active", user.id);

      return toastResult({ action: "update", description: "Faza je u toku." });
    }
    case PhaseIntents.Finish: {
      await advancePhase(params.id, requireId(formData.get("id")), "completed", user.id);

      return toastResult({ action: "update", description: "Faza je završena." });
    }
    case PhaseIntents.Delete: {
      await deletePhase(params.id, requireId(formData.get("id")), user.id);

      return toastResult({ action: "delete", description: "Faza je obrisana." });
    }
    case PhaseIntents.Reorder: {
      const order = requireId(formData.get("order")).split(",");

      if ((await reorderPhases(params.id, order)) === "saved") return { ok: true };

      return redirectWithToast(
        adminProjectPhasesHref(params.id),
        createActionToast({
          action: "error",
          description: "Faze su u međuvremenu promijenjene. Provjerite listu i pokušajte ponovo.",
        }),
      );
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  return withActionToast(serverAction());
}

const EDIT_PARAM = "uredi";
const NEW = "nova";

export default function AdminProjectPhases({
  actionData,
  loaderData,
  params,
}: Route.ComponentProps) {
  const { phases } = loaderData;
  const navigation = useNavigation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pageHref = adminProjectPhasesHref(params.id);
  const dialogHref = (value: string) =>
    `${pageHref}?${new URLSearchParams({ [EDIT_PARAM]: value }).toString()}`;
  const edited = searchParams.get(EDIT_PARAM);
  const phase = phases.find(({ id }) => id === edited) ?? null;
  const closeDialog = () => void navigate(pageHref, { preventScrollReset: true });

  useActionToast(actionData);

  return (
    <>
      <PhasesEditor phases={phases} newHref={dialogHref(NEW)} editHref={dialogHref} />

      <EditorDialog
        open={phase !== null || edited === NEW}
        onClose={closeDialog}
        title={phase ? "Uredi fazu" : "Nova faza"}
      >
        <PhaseForm
          phase={phase}
          lastResult={actionData && "result" in actionData ? actionData.result : null}
          submitting={isSubmittingIntent(navigation, PhaseIntents.Save)}
          onCancel={closeDialog}
        />
      </EditorDialog>
    </>
  );
}
