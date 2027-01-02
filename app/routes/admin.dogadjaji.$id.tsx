import { data, Link } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";
import { Printer, Users } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { BackLink } from "#app/components/ui/back-link";
import { Button } from "#app/components/ui/button";
import { useActionToast, withActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { EventActions } from "#app/features/posts/admin/components/event-actions";
import { EventDialog, eventDialogHref } from "#app/features/posts/admin/components/event-dialog";
import { PostStatusBadge } from "#app/features/posts/admin/components/post-status-badge";
import { SignupPrintList } from "#app/features/posts/admin/components/signup-print-list";
import { SignupRow } from "#app/features/posts/admin/components/signup-row";
import { SignupSummary } from "#app/features/posts/admin/components/signup-summary";
import { WaitingNames } from "#app/features/posts/admin/components/waiting-names";
import {
  getAdminEvent,
  type AdminEvent,
  type AdminEventSignups,
} from "#app/features/posts/admin/event-admin.server";
import { deletePost, setPostStatus } from "#app/features/posts/admin/post-admin.server";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import {
  approveNames,
  correctSignup,
  deleteSignup,
  enterSignup,
  limitName,
  saveSignupSettings,
  setSignupsClosed,
  turnOffSignups,
  type SignupTotal,
} from "#app/features/posts/admin/signup-admin.server";
import { SignupAdminIntents } from "#app/features/posts/admin/signup-intents";
import { eventDays, eventLine, sentenceStart } from "#app/features/posts/post-event";
import { adminEventHref, adminEventsHref, adminPostHref } from "#app/features/posts/post-routes";
import { peopleLabel } from "#app/features/posts/signups/signup";
import { SignupSchema } from "#app/features/posts/signups/signup-schema";
import { SignupSettingsSchema } from "#app/features/posts/signups/signup-settings-schema";
import { postsThatWouldNotify } from "#app/features/web-push/post-publication.server";
import { formatYmdDayMonthGenitive, getTodayYmd } from "#app/lib/date";
import { createIdFrom, requireId } from "#app/lib/id";
import { assertUnreachable, parseIntent } from "#app/lib/intent";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { createActionToast, toastResult } from "#app/lib/toast";
import { logger } from "#app/server/logger.server";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.dogadjaji.$id";

const EventIntents = {
  ...SignupAdminIntents,
  Publish: PostAdminIntents.Publish,
  Hide: PostAdminIntents.Hide,
  DeleteEvent: PostAdminIntents.Delete,
} as const;

export function meta({ loaderData }: Route.MetaArgs) {
  return buildNoindexMeta(
    `${loaderData?.event.title ?? "Događaj"} · Admin`,
    ROBOTS_NOINDEX_NOFOLLOW,
  );
}

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  // Read first, so a name changed while the list loads counts as not seen.
  const seenAt = Date.now();
  const event = await getAdminEvent(requireId(params.id));

  invariantResponse(event, "Događaj nije pronađen.", { status: 404 });

  const notifying = await postsThatWouldNotify([event]);

  return {
    event,
    notifiesOnPublish: notifying.has(event.id),
    seenAt,
    createId: crypto.randomUUID(),
    todayYmd: getTodayYmd(),
  };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const postId = requireId(params.id);
  const formData = await request.formData();
  const intent = parseIntent(formData, EventIntents);

  logger.info({ postId, userId: user.id, intent }, "event change requested");

  switch (intent) {
    case EventIntents.Publish:
    case EventIntents.Hide: {
      const status = intent === EventIntents.Publish ? "published" : "draft";

      return { ok: true as const, toast: await setPostStatus(postId, status, user.id) };
    }
    case EventIntents.DeleteEvent: {
      return redirectWithToast(adminEventsHref(), await deletePost(postId, user.id));
    }
    case EventIntents.Settings: {
      return saveSettings(postId, formData);
    }
    case EventIntents.TurnOff: {
      const off = await turnOffSignups(postId);

      return backToEvent(
        postId,
        off
          ? { action: "update", description: "Prijave su isključene." }
          : {
              action: "error",
              description: "Neko se u međuvremenu prijavio. Umjesto toga zatvorite prijave.",
            },
      );
    }
    case EventIntents.Save: {
      return saveSignup(postId, formData);
    }
    case EventIntents.Delete: {
      await deleteSignup({ id: requireId(formData.get("id")), postId });

      return backToEvent(postId, { action: "delete", description: "Prijava je obrisana." });
    }
    case EventIntents.Approve: {
      return approve(formData, { postId, id: requireId(formData.get("id")) });
    }
    case EventIntents.ApproveAll: {
      return approve(formData, { postId });
    }
    case EventIntents.Refuse: {
      await limitName({ id: requireId(formData.get("id")), postId, nameDisplay: "initials" });

      return toastResult({ action: "update", description: "Na spisku ostaju inicijali." });
    }
    case EventIntents.Unlist: {
      await limitName({ id: requireId(formData.get("id")), postId, nameDisplay: "hidden" });

      return toastResult({ action: "update", description: "Ime više nije na javnom spisku." });
    }
    case EventIntents.Close:
    case EventIntents.Reopen: {
      const closed = intent === EventIntents.Close;

      if (!(await setSignupsClosed({ postId, closed }))) return toastResult(NO_SIGNUPS);

      return toastResult({
        action: "update",
        description: closed ? "Prijave su zatvorene." : "Prijave su ponovo otvorene.",
      });
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  return withActionToast(serverAction());
}

type Toast = Parameters<typeof createActionToast>[0];

/** Someone else turned them off, or the names were deleted after the event. */
const NO_SIGNUPS: Toast = { action: "error", description: "Događaj više ne prima prijave." };
const SIGNUP_GONE: Toast = {
  action: "error",
  description: "Prijava nije sačuvana, jer više ne postoji.",
};

/** Someone else saved after the form was opened. The form keeps what was typed. */
const OUTDATED = {
  settings:
    "Postavke su se u međuvremenu promijenile, pa vaša izmjena nije sačuvana. Zatvorite ih i otvorite ponovo da vidite novo stanje.",
  signup:
    "Prijava se u međuvremenu promijenila, pa vaša izmjena nije sačuvana. Zatvorite je i otvorite ponovo da vidite novo stanje.",
};

/** Closes what is open beside the page and says what happened. */
function backToEvent(postId: string, toast: Toast) {
  return redirectWithToast(adminEventHref(postId), createActionToast(toast));
}

async function saveSettings(postId: string, formData: FormData) {
  const submission = parseWithZod(formData, { schema: SignupSettingsSchema });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  const saved = await saveSignupSettings({
    postId,
    settings: submission.value,
    basedOn: formData.get("basedOn"),
  });

  switch (saved.kind) {
    case "outdated": {
      return data(
        { result: submission.reply({ formErrors: [OUTDATED.settings] }) },
        { status: 409 },
      );
    }
    case "refused": {
      return data(
        { result: submission.reply({ fieldErrors: { lastDay: [saved.message] } }) },
        { status: 400 },
      );
    }
    case "not-possible": {
      return backToEvent(postId, {
        action: "error",
        description: "Prijave nisu sačuvane, jer događaj nema datum ili je prošao.",
      });
    }
    case "saved": {
      return backToEvent(postId, {
        action: saved.turnedOn ? "create" : "update",
        description: saved.turnedOn ? "Prijave su uključene." : "Postavke prijava su sačuvane.",
      });
    }
  }
}

async function saveSignup(postId: string, formData: FormData) {
  const submission = parseWithZod(formData, { schema: SignupSchema });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  const id = formData.get("id");
  const values = submission.value;

  if (!id) {
    const total = await enterSignup({ id: createIdFrom(formData), postId, values });

    return backToEvent(
      postId,
      total
        ? { action: "create", description: `Prijava je dodana.${overbookedNote(total)}` }
        : NO_SIGNUPS,
    );
  }

  const corrected = await correctSignup({
    id: requireId(id),
    postId,
    values,
    basedOn: formData.get("basedOn"),
  });

  switch (corrected.kind) {
    case "outdated": {
      return data({ result: submission.reply({ formErrors: [OUTDATED.signup] }) }, { status: 409 });
    }
    case "gone": {
      return backToEvent(postId, SIGNUP_GONE);
    }
    case "saved": {
      return backToEvent(postId, {
        action: "update",
        description: `Prijava je izmijenjena.${overbookedNote(corrected.total)}`,
      });
    }
  }
}

function overbookedNote({ people, capacity }: SignupTotal): string {
  return capacity !== null && people > capacity
    ? ` Ukupno: ${peopleLabel(people)}, a mjesta je ${capacity}.`
    : "";
}

async function approve(formData: FormData, which: { postId: string; id?: string }) {
  const seenAt = new Date(Number(formData.get("seenAt")));

  invariantResponse(!Number.isNaN(seenAt.getTime()), "Neispravan zahtjev.");

  const approved = await approveNames({ ...which, seenAt });

  return toastResult(
    approved
      ? {
          action: "update",
          description: which.id ? "Puno ime je odobreno." : "Puna imena su odobrena.",
        }
      : {
          action: "error",
          description: "Prijava se u međuvremenu promijenila. Pogledajte je i odobrite ponovo.",
        },
  );
}

export default function AdminEventPage({ actionData, loaderData }: Route.ComponentProps) {
  const { event, notifiesOnPublish, todayYmd } = loaderData;
  const { signups, dates } = event;
  const days = eventDays(dates);

  useActionToast(actionData);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 print:max-w-none print:p-0">
      <div className="space-y-8 print:hidden">
        <header className="space-y-4 wrap-anywhere">
          <BackLink to={adminEventsHref()} label="Događaji" className="min-h-11" />
          <div className="space-y-2">
            <PostStatusBadge status={event.status} />
            <h1 className="font-display text-2xl leading-tight font-semibold text-balance sm:text-3xl">
              {event.title}
            </h1>
            <ul className="text-muted-foreground space-y-0.5 text-sm">
              {dates.map((date) => (
                <li key={date.id}>{sentenceStart(eventLine(date))}</li>
              ))}
            </ul>
          </div>
          <EventActions event={event} notifiesOnPublish={notifiesOnPublish} />
        </header>

        {days ? null : (
          <Alert variant="warning" role="status">
            <AlertDescription>
              <p>
                Događaj još nema datum.{" "}
                <Link to={adminPostHref(event.id)} className="font-medium underline">
                  Upišite ga
                </Link>{" "}
                da biste događaj objavili i primali prijave.
              </p>
            </AlertDescription>
          </Alert>
        )}

        {signups ? (
          <Signups event={event} signups={signups} seenAt={loaderData.seenAt} />
        ) : days && days.endsOn >= todayYmd ? (
          <SignupsOff eventId={event.id} />
        ) : null}
      </div>

      {signups && signups.entries.length > 0 ? (
        <SignupPrintList title={event.title} dates={dates} {...signups} />
      ) : null}

      <EventDialog
        event={event}
        createId={loaderData.createId}
        seenAt={loaderData.seenAt}
        lastResult={actionData && "result" in actionData ? actionData.result : null}
      />
    </main>
  );
}

function SignupsOff({ eventId }: { eventId: string }) {
  return (
    <section aria-labelledby="signups-heading">
      <h2 id="signups-heading" className="font-display mb-3 text-xl font-semibold">
        Prijave
      </h2>
      <AdminPanel className="space-y-4 p-4 sm:p-5">
        <p className="text-pretty">
          Prijave nisu uključene. Uključite ih ako želite znati koliko ljudi dolazi.
        </p>
        <Button asChild variant="outline" className="min-h-11 w-full sm:w-auto">
          <Link to={eventDialogHref(eventId, "settings")} preventScrollReset>
            <Users aria-hidden="true" />
            Uključi prijave
          </Link>
        </Button>
      </AdminPanel>
    </section>
  );
}

function Signups({
  event,
  signups,
  seenAt,
}: {
  event: AdminEvent;
  signups: AdminEventSignups;
  seenAt: number;
}) {
  const { entries, settings, state, deletedOn } = signups;

  return (
    <>
      <SignupSummary
        event={event}
        signups={signups}
        newHref={eventDialogHref(event.id, "new")}
        settingsHref={eventDialogHref(event.id, "settings")}
      />

      {settings.namesPublic && state.kind !== "finished" ? (
        <WaitingNames signups={entries} seenAt={seenAt} />
      ) : null}

      {entries.length > 0 ? (
        <section aria-labelledby="entries-heading">
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
            <h2 id="entries-heading" className="font-display text-xl font-semibold">
              Prijavljeni
            </h2>
            <Button
              type="button"
              variant="link"
              className="min-h-11 px-0 has-[>svg]:px-0"
              onClick={() => print()}
            >
              <Printer aria-hidden="true" />
              Odštampaj spisak
            </Button>
          </div>
          <AdminPanel className="mt-2">
            <ul className="divide-border divide-y">
              {entries.map((signup) => (
                <SignupRow
                  key={signup.id}
                  signup={signup}
                  editHref={eventDialogHref(event.id, "edit", signup.id)}
                  namesPublic={settings.namesPublic}
                />
              ))}
            </ul>
          </AdminPanel>
          <p className="text-muted-foreground mt-2 text-xs">
            Ovaj spisak vide samo urednici.
            {deletedOn ? ` Imena se brišu ${formatYmdDayMonthGenitive(deletedOn)}.` : null}
          </p>
        </section>
      ) : null}
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <SegmentErrorBoundary
      error={error}
      tone="admin"
      backTo={adminEventsHref()}
      backLabel="Nazad na događaje"
    />
  );
}
