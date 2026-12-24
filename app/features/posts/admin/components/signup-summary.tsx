import { Link, useSubmit } from "react-router";

import {
  Ellipsis,
  ExternalLink,
  Lock,
  LockOpen,
  QrCode,
  SlidersHorizontal,
  UserPlus,
} from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { ShareButton } from "#app/components/share-button";
import { Button } from "#app/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#app/components/ui/dropdown-menu";
import { ProgressBar } from "#app/components/ui/progress-bar";
import type { AdminEvent, AdminEventSignups } from "#app/features/posts/admin/event-admin.server";
import { SignupAdminIntents } from "#app/features/posts/admin/signup-intents";
import { ButtonRow } from "#app/features/posts/components/button-row";
import { adminEventQrHref, signupHref } from "#app/features/posts/post-routes";
import { PEOPLE } from "#app/features/posts/signups/signup";
import { formatYmdDayMonthGenitive, getTodayYmd } from "#app/lib/date";
import { countLabel, nounFor } from "#app/lib/plural";

type SignupSummaryProps = {
  event: Pick<AdminEvent, "id" | "status">;
  signups: AdminEventSignups;
  /** Opens the form for someone new. */
  newHref: string;
  settingsHref: string;
};

/** How many people come and what an editor can do about it. */
export function SignupSummary({ event, signups, newHref, settingsHref }: SignupSummaryProps) {
  const { state, deletedOn, namesDeleted } = signups;
  const isPublic = event.status === "published";
  // Without a date there is nothing for the last day to follow.
  const changeable = state.kind !== "finished" && deletedOn !== null;

  return (
    <section aria-labelledby="signups-heading">
      <div className="mb-2 flex min-h-11 items-center justify-between gap-4">
        <h2 id="signups-heading" className="font-display text-xl font-semibold">
          Prijave
        </h2>
        {changeable ? (
          <MoreActions eventId={event.id} isPublic={isPublic} signups={signups} />
        ) : null}
      </div>
      <AdminPanel className="space-y-4 p-4 sm:p-5">
        <Totals signups={signups} />
        {deletedOn && namesDeleted ? (
          <p className="text-muted-foreground text-sm">
            Imena su obrisana {formatYmdDayMonthGenitive(deletedOn)}.
          </p>
        ) : (
          <ButtonRow>
            {isPublic && state.kind === "open" ? (
              <ShareButton
                path={signupHref(event.id)}
                label="Podijeli link"
                variant="default"
                size="default"
                className="min-h-11 @max-lg:basis-full!"
              />
            ) : null}
            <Button asChild variant="outline" className="min-h-11">
              <Link to={newHref} preventScrollReset>
                <UserPlus aria-hidden="true" />
                Dodaj prijavu
              </Link>
            </Button>
            {changeable ? (
              <Button asChild variant="outline" className="min-h-11">
                <Link to={settingsHref} preventScrollReset>
                  <SlidersHorizontal aria-hidden="true" />
                  Postavke
                </Link>
              </Button>
            ) : null}
          </ButtonRow>
        )}
      </AdminPanel>
      {isPublic || state.kind === "finished" ? null : (
        <p className="text-muted-foreground mt-2 text-sm">
          Ljudi se mogu prijaviti kad objavite događaj.
        </p>
      )}
    </section>
  );
}

const SIGNUPS = { one: "prijava", few: "prijave", other: "prijava" };

function Totals({ signups }: { signups: AdminEventSignups }) {
  const {
    people,
    entries,
    settings: { capacity },
  } = signups;
  const [label, detail] = stateLines(signups);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <p className="text-primary text-4xl leading-tight font-bold tabular-nums">{people}</p>
          <p className="text-muted-foreground text-sm">
            {[
              capacity === null ? nounFor(people, PEOPLE) : `od ${capacity} mjesta`,
              entries.length > 0 ? countLabel(entries.length, SIGNUPS) : null,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
        <p className="text-muted-foreground ml-auto text-right text-sm">
          {label} <strong className="text-foreground block font-semibold">{detail}</strong>
        </p>
      </div>
      {capacity === null ? null : (
        <ProgressBar percent={Math.min(100, (people / capacity) * 100)} className="h-2" />
      )}
    </div>
  );
}

/** Two short lines beside the number. */
function stateLines({
  state,
  settings: { lastDay },
}: AdminEventSignups): [label: string, detail: string] {
  switch (state.kind) {
    case "open": {
      return ["Otvorene do", formatYmdDayMonthGenitive(lastDay)];
    }
    case "full": {
      return ["Mjesta su", "popunjena"];
    }
    case "closed": {
      return ["Prijave su", "zatvorene"];
    }
    case "finished": {
      return ["Događaj je", "završen"];
    }
  }
}

function MoreActions({
  eventId,
  isPublic,
  signups,
}: {
  eventId: string;
  isPublic: boolean;
  signups: AdminEventSignups;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="size-11"
          aria-label="Više radnji za prijave"
        >
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <ClosingItem signups={signups} />
        <DropdownMenuItem asChild>
          <Link to={adminEventQrHref(eventId)}>
            <QrCode aria-hidden="true" />
            QR plakat
          </Link>
        </DropdownMenuItem>
        {isPublic ? (
          <DropdownMenuItem asChild>
            <Link to={signupHref(eventId)}>
              <ExternalLink aria-hidden="true" />
              Stranica za prijavu
            </Link>
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Past the last day only the settings can open the sign-ups again. */
function ClosingItem({ signups: { settings, closedByEditor } }: { signups: AdminEventSignups }) {
  const submit = useSubmit();

  if (settings.lastDay < getTodayYmd()) return null;

  const { Icon, label, intent } = closedByEditor
    ? { Icon: LockOpen, label: "Ponovo otvori prijave", intent: SignupAdminIntents.Reopen }
    : { Icon: Lock, label: "Zatvori prijave", intent: SignupAdminIntents.Close };

  return (
    <DropdownMenuItem onSelect={() => void submit({ intent }, { method: "post" })}>
      <Icon aria-hidden="true" />
      {label}
    </DropdownMenuItem>
  );
}
