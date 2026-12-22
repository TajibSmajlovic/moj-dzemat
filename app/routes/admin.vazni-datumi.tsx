import { data, href, Link, useNavigate, useNavigation, useSearchParams } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";
import type { ImportantDate } from "#generated/prisma/client";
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
import { useActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { ImportantDateForm } from "#app/features/important-dates/admin/components/important-date-form";
import { ImportantDateList } from "#app/features/important-dates/admin/components/important-date-list";
import {
  ImportantDateIntents,
  type ImportantDateIntent,
} from "#app/features/important-dates/admin/important-date-intents";
import { ImportantDateFormSchema } from "#app/features/important-dates/important-date-schema";
import { getAdminImportantDates } from "#app/features/important-dates/important-dates.server";
import { planReminder, type ReminderPlan } from "#app/features/important-dates/reminder";
import { cancelNotifications } from "#app/features/web-push/notification.server";
import { remindersEnabled } from "#app/features/web-push/reminder-clock.server";
import { dateToYmd, ymdToUtcDate } from "#app/lib/date";
import { createIdFrom, requireId } from "#app/lib/id";
import { assertUnreachable, parseIntent, useSubmittingRowId } from "#app/lib/intent";
import { invariant } from "#app/lib/invariant";
import { createActionToast } from "#app/lib/toast";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.vazni-datumi";

async function decidedReminderDays(id: string | null) {
  if (!id) return [];

  const decisions = await prisma.pushNotification.findMany({
    where: { category: "dates", sourceId: id },
    select: { eventDay: true },
  });

  return decisions.flatMap(({ eventDay }) => eventDay ?? []);
}

export async function loader({ context, url }: Route.LoaderArgs) {
  context.get(adminUserContext);
  const [importantDates, decidedDays] = await Promise.all([
    getAdminImportantDates(),
    decidedReminderDays(url.searchParams.get("edit")),
  ]);

  return {
    importantDates,
    decidedDays,
    canSchedule: remindersEnabled(),
    createId: crypto.randomUUID(),
  };
}

export async function action({ request, context }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, ImportantDateIntents);

  switch (intent) {
    case ImportantDateIntents.Delete: {
      return handleDelete(formData, user.id);
    }
    case ImportantDateIntents.Create:
    case ImportantDateIntents.Update: {
      return handleUpsert(intent, formData, user.id);
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

async function handleDelete(formData: FormData, userId: string) {
  const id = requireId(formData.get("id"));

  await prisma.$transaction(async (tx) => {
    await tx.importantDate.delete({ where: { id } });
    await cancelNotifications(tx, { category: "dates", sourceId: id }, new Date());
  });

  logger.info({ importantDateId: id, userId }, "important date deleted");

  return {
    ok: true,
    toast: createActionToast({
      action: "delete",
      description: "Važan datum je obrisan.",
    }),
  };
}

const REMINDER_ERRORS = {
  unavailable: "Podsjetnici nisu dostupni.",
  "slot-passed": "Vrijeme podsjetnika je prošlo. Odaberite drugi termin.",
} satisfies Record<Exclude<ReminderPlan["kind"], "ok">, string>;

async function handleUpsert(
  intent: typeof ImportantDateIntents.Create | typeof ImportantDateIntents.Update,
  formData: FormData,
  userId: string,
) {
  const submission = parseWithZod(formData, { schema: ImportantDateFormSchema });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  const {
    title,
    date,
    description,
    recursYearly,
    reminder,
    reminderMessage = null,
  } = submission.value;
  const dateValue = ymdToUtcDate(date);

  invariant(dateValue, "Schema guarantees a valid YMD date");

  const existing =
    intent === ImportantDateIntents.Update
      ? await prisma.importantDate.findUniqueOrThrow({
          where: { id: requireId(formData.get("id")) },
        })
      : null;
  const now = new Date();
  const plan = planReminder({
    stored: existing && { ...existing, date: dateToYmd(existing.date) },
    // Without reminder controls the form submits no choice, so the stored one stays.
    submitted: reminder ? { reminder, reminderMessage } : null,
    date,
    recursYearly,
    schedulingEnabled: remindersEnabled(),
    decidedDays: await decidedReminderDays(existing?.id ?? null),
    now,
  });

  if (plan.kind !== "ok") {
    return data(
      { result: submission.reply({ fieldErrors: { reminder: [REMINDER_ERRORS[plan.kind]] } }) },
      { status: 400 },
    );
  }

  const values = {
    title,
    date: dateValue,
    description,
    recursYearly,
    reminder: plan.reminder,
    reminderMessage: plan.reminderMessage,
    nextReminderAt: plan.nextReminderAt,
  };
  const importantDateId = existing
    ? await updateImportantDate(existing, values, plan.rescheduled, now)
    : await createImportantDate(values, createIdFrom(formData));

  logger.info(
    { importantDateId, userId, intent, date: dateToYmd(dateValue), recursYearly },
    "important date saved",
  );

  return redirectWithToast(
    href("/admin/vazni-datumi"),
    createActionToast(
      intent === ImportantDateIntents.Create
        ? {
            action: "create",
            description: "Važan datum je uspješno dodan.",
          }
        : {
            action: "update",
            description: "Važan datum je uspješno ažuriran.",
          },
    ),
  );
}

type ImportantDateValues = Pick<
  ImportantDate,
  | "title"
  | "date"
  | "description"
  | "recursYearly"
  | "reminder"
  | "reminderMessage"
  | "nextReminderAt"
>;

async function updateImportantDate(
  existing: ImportantDate,
  values: ImportantDateValues,
  rescheduled: boolean,
  now: Date,
): Promise<string> {
  // Queued work carries the old text and schedule, so any change makes it obsolete.
  const queuedWorkObsolete =
    rescheduled ||
    existing.title !== values.title ||
    existing.reminderMessage !== values.reminderMessage;

  await prisma.$transaction(async (tx) => {
    await tx.importantDate.update({
      where: { id: existing.id, updatedAt: existing.updatedAt },
      data: values,
    });

    if (queuedWorkObsolete) {
      await cancelNotifications(tx, { category: "dates", sourceId: existing.id }, now);
    }
  });

  return existing.id;
}

async function createImportantDate(
  values: ImportantDateValues,
  id: string | undefined,
): Promise<string> {
  const created = id
    ? await prisma.importantDate.upsert({
        where: { id },
        create: { id, ...values },
        update: {},
      })
    : await prisma.importantDate.create({ data: values });

  return created.id;
}

export default function AdminImportantDates({ actionData, loaderData }: Route.ComponentProps) {
  const { importantDates } = loaderData;
  const navigation = useNavigation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useActionToast(actionData);

  const deletingId = useSubmittingRowId<ImportantDateIntent>(
    navigation,
    ImportantDateIntents.Delete,
  );

  const editId = searchParams.get("edit");
  const creating = searchParams.get("new") === "1";
  const editingImportantDate = editId
    ? (importantDates.find((importantDate) => importantDate.id === editId) ?? null)
    : null;
  const sheetOpen = creating || Boolean(editingImportantDate);

  const submittingForm =
    navigation.state === "submitting" &&
    (navigation.formData?.get("intent") === ImportantDateIntents.Create ||
      navigation.formData?.get("intent") === ImportantDateIntents.Update);

  const closeSheet = () => void navigate(href("/admin/vazni-datumi"));

  const newHref = `${href("/admin/vazni-datumi")}?new=1`;
  const getEditHref = (id: string) =>
    `${href("/admin/vazni-datumi")}?${new URLSearchParams({ edit: id }).toString()}`;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <AdminPageHeader
        title="Važni datumi"
        description="Upravljajte predstojećim važnim datumima koji se prikazuju na početnoj stranici."
        actions={
          <Button asChild size="lg" className="gap-2 rounded-xl shadow-lg">
            <Link to={newHref}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              Novi datum
            </Link>
          </Button>
        }
      />

      <ImportantDateList
        importantDates={importantDates}
        deletingId={deletingId}
        getEditHref={getEditHref}
      />

      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          if (!open) closeSheet();
        }}
      >
        <SheetContent side="right" className="w-full p-0 sm:max-w-lg">
          <SheetHeader className="border-border border-b">
            <SheetTitle className="font-display text-lg">
              {editingImportantDate ? "Uredi datum" : "Novi datum"}
            </SheetTitle>
            <SheetDescription>
              {editingImportantDate
                ? "Izmjene se odmah primjenjuju na početnu stranicu."
                : "Prikazuje se na početnoj. Ako događaj ima objavu, dodajte termin u toj objavi, a ne ovdje."}
            </SheetDescription>
          </SheetHeader>
          <ImportantDateForm
            canSchedule={loaderData.canSchedule}
            decidedDays={loaderData.decidedDays}
            createId={loaderData.createId}
            importantDate={editingImportantDate}
            lastResult={actionData && "result" in actionData ? actionData.result : null}
            submitting={submittingForm}
            onCancel={closeSheet}
          />
        </SheetContent>
      </Sheet>
    </main>
  );
}
