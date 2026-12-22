import { data, Link, useNavigate, useNavigation, useSearchParams } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";
import { Plus } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "#app/components/ui/sheet";
import { useActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { PhaseForm, PhaseList } from "#app/features/projects/admin/components/phases-editor";
import { PhaseIntents } from "#app/features/projects/admin/project-intents";
import {
  deletePhase,
  getProjectPhases,
  reorderPhases,
  savePhase,
} from "#app/features/projects/admin/project-phases.server";
import { adminProjectPhasesHref } from "#app/features/projects/project-routes";
import { ProjectPhaseSchema } from "#app/features/projects/project-schema";
import { requireId } from "#app/lib/id";
import { assertUnreachable, isSubmittingIntent, parseIntent } from "#app/lib/intent";
import { createActionToast } from "#app/lib/toast";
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

      const phaseId = formData.get("id");

      await savePhase(
        params.id,
        typeof phaseId === "string" ? phaseId : null,
        submission.value,
        user.id,
      );

      return redirectWithToast(
        adminProjectPhasesHref(params.id),
        createActionToast({ action: "update", description: "Faza je sačuvana." }),
      );
    }
    case PhaseIntents.Delete: {
      await deletePhase(params.id, requireId(formData.get("id")), user.id);

      return {
        ok: true,
        toast: createActionToast({ action: "delete", description: "Faza je obrisana." }),
      };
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
  const sheetHref = (value: string) =>
    `${pageHref}?${new URLSearchParams({ [EDIT_PARAM]: value }).toString()}`;
  const edited = searchParams.get(EDIT_PARAM);
  const phase = phases.find(({ id }) => id === edited) ?? null;
  const closeSheet = () => void navigate(pageHref, { preventScrollReset: true });

  useActionToast(actionData);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground max-w-xl text-sm">
          Više faza može biti u toku istovremeno. Redoslijed ovdje je redoslijed na stranici
          projekta.
        </p>
        <Button asChild className="min-h-11 gap-2">
          <Link to={sheetHref(NEW)} preventScrollReset>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova faza
          </Link>
        </Button>
      </div>

      <PhaseList phases={phases} editHref={sheetHref} />

      <Sheet
        open={phase !== null || edited === NEW}
        onOpenChange={(open) => {
          if (!open) closeSheet();
        }}
      >
        <SheetContent
          side="right"
          aria-describedby={undefined}
          className="w-full gap-0 p-0 sm:max-w-lg"
        >
          <SheetHeader className="border-border border-b pr-14">
            <SheetTitle className="font-display text-lg">
              {phase ? "Uredi fazu" : "Nova faza"}
            </SheetTitle>
          </SheetHeader>
          <PhaseForm
            phase={phase}
            lastResult={actionData && "result" in actionData ? actionData.result : null}
            submitting={isSubmittingIntent(navigation, PhaseIntents.Save)}
            onCancel={closeSheet}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
