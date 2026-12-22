import { data, href, useNavigate, useNavigation, useSearchParams } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";
import type { Prisma, SiteAnnouncement } from "#generated/prisma/client";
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
import {
  AnnouncementIntents,
  type AnnouncementIntent,
} from "#app/features/announcements/admin/announcement-intents";
import { AnnouncementForm } from "#app/features/announcements/admin/components/announcement-form";
import { AnnouncementList } from "#app/features/announcements/admin/components/announcement-list";
import {
  announcementAlertText,
  AnnouncementFormSchema,
} from "#app/features/announcements/announcement-schema";
import {
  deactivateOtherAnnouncements,
  invalidateActiveAnnouncement,
} from "#app/features/announcements/site-announcement.server";
import { adminUserContext } from "#app/features/auth/auth-context";
import { kickWebPushDispatcher } from "#app/features/web-push/dispatcher.server";
import {
  cancelNotifications,
  queueNotification,
  type PublicationDecision,
} from "#app/features/web-push/notification.server";
import { createIdFrom, requireId } from "#app/lib/id";
import { assertUnreachable, parseIntent, useSubmittingRowId } from "#app/lib/intent";
import { createActionToast } from "#app/lib/toast";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";
import { logger } from "#app/server/logger.server";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.obavijesna-traka";

export async function loader({ context }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const announcements = await prisma.siteAnnouncement.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      message: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  const pushEnabled = env().WEB_PUSH_ENABLED;
  const decisions = await prisma.pushNotification.findMany({
    where: { category: "announcements", sourceId: { in: announcements.map((row) => row.id) } },
    select: { sourceId: true },
  });
  const notified = new Set(decisions.map((row) => row.sourceId));

  return {
    pushEnabled,
    createId: crypto.randomUUID(),
    announcements: announcements.map((row) => ({
      ...row,
      notified: notified.has(row.id),
      canNotify: pushEnabled && !notified.has(row.id),
    })),
  };
}

export async function action({ request, context }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, AnnouncementIntents);

  switch (intent) {
    case AnnouncementIntents.Delete: {
      return handleDelete(formData, user.id);
    }
    case AnnouncementIntents.Activate:
    case AnnouncementIntents.Deactivate: {
      return setActive(formData, user.id, intent === AnnouncementIntents.Activate);
    }
    case AnnouncementIntents.Create:
    case AnnouncementIntents.Update: {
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
    await tx.siteAnnouncement.delete({ where: { id } });
    await cancelNotifications(tx, { category: "announcements", sourceId: id }, new Date());
  });

  invalidateActiveAnnouncement();

  logger.info({ announcementId: id, userId }, "site announcement deleted");

  return {
    ok: true,
    toast: createActionToast({
      action: "delete",
      description: "Poruka na traci je obrisana.",
    }),
  };
}

async function replaceBanner(tx: Prisma.TransactionClient, now: Date, id?: string) {
  const others = await tx.siteAnnouncement.findMany({
    where: { isActive: true, id: { not: id } },
    select: { id: true },
  });

  for (const other of others) {
    await cancelNotifications(tx, { category: "announcements", sourceId: other.id }, now);
  }

  await deactivateOtherAnnouncements(tx, id);
}

async function setActive(formData: FormData, userId: string, nextActive: boolean) {
  const id = requireId(formData.get("id"));
  const now = new Date();

  const version = formData.get("version");
  const applied = await prisma.$transaction(async (tx) => {
    const row = await tx.siteAnnouncement.findUnique({ where: { id } });

    if (!row) return false;
    if (row.isActive === nextActive) return true;
    if (version !== row.updatedAt.toISOString()) return false;

    if (nextActive) {
      await replaceBanner(tx, now, id);
    } else {
      await cancelNotifications(tx, { category: "announcements", sourceId: id }, now);
    }

    await tx.siteAnnouncement.update({ where: { id }, data: { isActive: nextActive } });

    return true;
  });

  if (!applied) {
    return data(
      { ok: false, toast: createActionToast({ action: "error", description: STALE_EDIT }) },
      { status: 409 },
    );
  }

  invalidateActiveAnnouncement();

  logger.info(
    { announcementId: id, userId, isActive: nextActive },
    "site announcement visibility toggled",
  );

  return {
    ok: true,
    toast: createActionToast({
      action: "activate",
      description: nextActive ? "Poruka na traci je prikazana." : "Poruka na traci je skrivena.",
    }),
  };
}

const STALE_EDIT = "Poruka je u međuvremenu izmijenjena. Osvježite stranicu i pokušajte ponovo.";

/** Why the subscriber alert cannot go out with this save, or `null` when it can. */
function alertProblem(isActive: boolean, id: string | undefined): string | null {
  if (!env().WEB_PUSH_ENABLED) {
    return "Obavijesti nisu dostupne.";
  }

  if (!isActive) {
    return "Obavijest se može poslati samo uz aktivnu poruku.";
  }

  // Without a stable id a repeated submission could alert subscribers twice.
  return id ? null : "Osvježite stranicu i pokušajte ponovo.";
}

type AnnouncementSave = {
  id: string | undefined;
  updating: boolean;
  version: FormDataEntryValue | null;
  message: string;
  isActive: boolean;
  notify: boolean;
};

type SaveOutcome =
  { kind: "saved"; announcementId: string; decision: PublicationDecision } | { kind: "stale" };

async function saveAnnouncement(
  tx: Prisma.TransactionClient,
  save: AnnouncementSave,
  now: Date,
): Promise<SaveOutcome> {
  const existing = save.id
    ? await tx.siteAnnouncement.findUnique({ where: { id: save.id } })
    : null;

  if (existing && !save.updating) {
    // A repeated create submission: the first one already saved it.
    return { kind: "saved", announcementId: existing.id, decision: "existing" };
  }

  if (save.updating && isStaleEdit(save, existing)) {
    return { kind: "stale" };
  }

  const saved = await writeBanner(tx, save, existing, now);
  const decision = save.notify
    ? await queueNotification(
        tx,
        {
          category: "announcements",
          sourceId: saved.id,
          message: announcementAlertText(saved.message),
        },
        now,
      )
    : "not-applicable";

  return { kind: "saved", announcementId: saved.id, decision };
}

function isStaleEdit(save: AnnouncementSave, existing: SiteAnnouncement | null): boolean {
  if (!existing) {
    return true;
  }

  const changedSinceLoad = save.version !== existing.updatedAt.toISOString();
  // The form offers the alert only while the banner is inactive.
  const alertNoLongerOffered = save.notify && existing.isActive;

  return changedSinceLoad || alertNoLongerOffered;
}

async function writeBanner(
  tx: Prisma.TransactionClient,
  { id, message, isActive }: AnnouncementSave,
  existing: SiteAnnouncement | null,
  now: Date,
): Promise<SiteAnnouncement> {
  if (isActive) {
    await replaceBanner(tx, now, id);
  }

  if (!existing) {
    return tx.siteAnnouncement.create({ data: { id, message, isActive } });
  }

  // A queued alert carries the old text, and a hidden banner needs no alert.
  if (!isActive || existing.message !== message) {
    await cancelNotifications(tx, { category: "announcements", sourceId: existing.id }, now);
  }

  return tx.siteAnnouncement.update({ where: { id: existing.id }, data: { message, isActive } });
}

const SAVED_TOAST = {
  [AnnouncementIntents.Create]: {
    action: "create",
    queued: "Poruka je dodana. Obavijest čeka slanje.",
    saved: "Poruka na obavijesnoj traci je uspješno dodana.",
  },
  [AnnouncementIntents.Update]: {
    action: "update",
    queued: "Poruka je ažurirana. Obavijest čeka slanje.",
    saved: "Poruka na obavijesnoj traci je uspješno ažurirana.",
  },
} as const;

async function handleUpsert(
  intent: typeof AnnouncementIntents.Create | typeof AnnouncementIntents.Update,
  formData: FormData,
  userId: string,
) {
  const submission = parseWithZod(formData, { schema: AnnouncementFormSchema });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  const { message, isActive } = submission.value;
  const notify = submission.value.notify === "on";
  const updating = intent === AnnouncementIntents.Update;
  const id = updating ? requireId(formData.get("id")) : createIdFrom(formData);
  const problem = notify ? alertProblem(isActive, id) : null;

  if (problem) {
    return data(
      { result: submission.reply({ fieldErrors: { notify: [problem] } }) },
      { status: 400 },
    );
  }

  const now = new Date();
  const outcome = await prisma.$transaction((tx) =>
    saveAnnouncement(
      tx,
      { id, updating, version: formData.get("version"), message, isActive, notify },
      now,
    ),
  );

  if (outcome.kind === "stale") {
    return data({ result: submission.reply({ formErrors: [STALE_EDIT] }) }, { status: 409 });
  }

  const { announcementId, decision } = outcome;

  if (decision === "queued") {
    kickWebPushDispatcher({ bypassCooldown: true });
  }

  invalidateActiveAnnouncement();

  logger.info(
    { announcementId, userId, intent, isActive, messageLength: message.length, decision },
    "site announcement saved",
  );

  const toast = SAVED_TOAST[intent];

  return redirectWithToast(
    href("/admin/obavijesna-traka"),
    createActionToast({
      action: toast.action,
      description: decision === "queued" ? toast.queued : toast.saved,
    }),
  );
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  return withActionToast(serverAction());
}

export default function AdminAnnouncementBar({ actionData, loaderData }: Route.ComponentProps) {
  const { announcements } = loaderData;
  const navigation = useNavigation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useActionToast(actionData);

  const deletingId = useSubmittingRowId<AnnouncementIntent>(navigation, AnnouncementIntents.Delete);

  const editId = searchParams.get("edit");
  const creating = searchParams.get("new") === "1";
  const editingAnnouncement = editId
    ? (announcements.find((announcement) => announcement.id === editId) ?? null)
    : null;
  const sheetOpen = creating || Boolean(editingAnnouncement);

  const submittingForm =
    navigation.state === "submitting" &&
    (navigation.formData?.get("intent") === AnnouncementIntents.Create ||
      navigation.formData?.get("intent") === AnnouncementIntents.Update);

  const closeSheet = () => void navigate(href("/admin/obavijesna-traka"));
  const openNew = () => void navigate(`${href("/admin/obavijesna-traka")}?new=1`);

  const openEdit = (id: string, activate = false) => {
    const params = new URLSearchParams({ edit: id });

    if (activate) params.set("activate", "1");

    void navigate(`${href("/admin/obavijesna-traka")}?${params.toString()}`);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <AdminPageHeader
        title="Obavijesna traka"
        description="Traka na vrhu javne stranice. Samo jedna poruka može biti aktivna, a nova aktivacija automatski deaktivira prethodnu."
        actions={
          <Button type="button" size="lg" className="gap-2 rounded-xl shadow-lg" onClick={openNew}>
            <Plus className="h-5 w-5" aria-hidden="true" />
            Nova poruka
          </Button>
        }
      />

      <AnnouncementList announcements={announcements} deletingId={deletingId} onEdit={openEdit} />

      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          if (!open) closeSheet();
        }}
      >
        <SheetContent side="right" className="w-full p-0 sm:max-w-lg">
          <SheetHeader className="border-border border-b">
            <SheetTitle className="font-display text-lg">
              {editingAnnouncement ? "Uredi poruku" : "Nova poruka"}
            </SheetTitle>
            <SheetDescription>
              {editingAnnouncement
                ? "Izmjene se trenutno primjenjuju na traku."
                : "Kratka poruka koja se prikazuje na vrhu javne stranice."}
            </SheetDescription>
          </SheetHeader>
          <AnnouncementForm
            activate={searchParams.get("activate") === "1"}
            createId={loaderData.createId}
            pushEnabled={loaderData.pushEnabled}
            announcement={editingAnnouncement}
            lastResult={actionData && "result" in actionData ? actionData.result : null}
            submitting={submittingForm}
            onCancel={closeSheet}
          />
        </SheetContent>
      </Sheet>
    </main>
  );
}
