import { Link } from "react-router";

import { CalendarCheck, Plus } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { AdminRow } from "#app/components/admin/admin-row";
import { DateTile, UndatedTile } from "#app/components/date-tile";
import { EmptyState } from "#app/components/empty-state";
import { Badge } from "#app/components/ui/badge";
import { Button } from "#app/components/ui/button";
import { ShowMore } from "#app/components/ui/show-more";
import type { AdminEventRow } from "#app/features/posts/admin/event-admin.server";
import { currentEvent, splitByToday, whenAndWhere } from "#app/features/posts/post-event";
import { adminEventHref, adminNewPostHref } from "#app/features/posts/post-routes";
import { countLabel } from "#app/lib/plural";

type EventsAdminListProps = { events: AdminEventRow[]; todayYmd: string };

/** Every event: what is not public yet, what is coming, and what has passed by year. */
export function EventsAdminList({ events, todayYmd }: EventsAdminListProps) {
  if (events.length === 0) {
    return (
      <EmptyState
        icon={CalendarCheck}
        heading="Još nema događaja"
        description="Dodajte iftar, predavanje ili izlet. Uz datum i mjesto možete primati i prijave."
        action={
          <Button asChild size="lg">
            <Link to={adminNewPostHref({ type: "dogadjaj" })}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              Novi događaj
            </Link>
          </Button>
        }
      />
    );
  }

  const drafts = events.filter(({ status }) => status === "draft");
  const draftsByDay = splitByToday(drafts, todayYmd);
  const undated = drafts.filter(({ dates }) => dates.length === 0);
  const { upcoming, past } = splitByToday(
    events.filter(({ status }) => status === "published"),
    todayYmd,
  );

  return (
    <div className="space-y-8">
      <EventGroup
        heading="Neobjavljeno"
        events={[...draftsByDay.upcoming, ...undated, ...draftsByDay.past]}
        todayYmd={todayYmd}
      />
      <EventGroup heading="Naredni" events={upcoming} todayYmd={todayYmd} />
      <PastEvents events={past} todayYmd={todayYmd} />
    </div>
  );
}

function EventGroup({ heading, events, todayYmd }: EventsAdminListProps & { heading: string }) {
  return events.length > 0 ? (
    <section aria-label={heading}>
      <h2 className="font-display mb-3 text-lg font-semibold">{heading}</h2>
      <EventRows events={events} todayYmd={todayYmd} />
    </section>
  ) : null;
}

/** The tiles leave out the year, so each year has its own list and only the last one is open. */
function PastEvents({ events, todayYmd }: EventsAdminListProps) {
  const yearOf = ({ dates }: AdminEventRow) => currentEvent(dates, todayYmd)?.day.slice(0, 4);
  const [latest, ...earlier] = [...new Set(events.map((event) => yearOf(event)))].map((year) => ({
    year,
    rows: events.filter((event) => yearOf(event) === year),
  }));

  if (!latest) return null;

  const list = ({ year, rows }: typeof latest) => (
    <div key={year}>
      <h3 className="text-muted-foreground mb-2 text-sm font-medium">{year}.</h3>
      <EventRows events={rows} todayYmd={todayYmd} />
    </div>
  );

  return (
    <section aria-label="Prošli">
      <h2 className="font-display mb-1 text-lg font-semibold">Prošli</h2>
      {list(latest)}
      {earlier.length > 0 ? (
        <div className="mt-2">
          <ShowMore
            variant="text"
            label={`Prikaži još (${earlier.reduce((sum, { rows }) => sum + rows.length, 0)})`}
          >
            <div className="mt-2 space-y-5">{earlier.map((year) => list(year))}</div>
          </ShowMore>
        </div>
      ) : null}
    </section>
  );
}

function EventRows({ events, todayYmd }: EventsAdminListProps) {
  return (
    <AdminPanel>
      <ul className="divide-border divide-y">
        {events.map((event) => (
          <EventRow key={event.id} event={event} todayYmd={todayYmd} />
        ))}
      </ul>
    </AdminPanel>
  );
}

const NAMES_WAITING = { one: "ime čeka", few: "imena čekaju", other: "imena čeka" };

function EventRow({ event, todayYmd }: { event: AdminEventRow; todayYmd: string }) {
  const { id, title, dates, signups, waitingNames } = event;
  const day = currentEvent(dates, todayYmd)?.day;

  return (
    <AdminRow
      to={adminEventHref(id)}
      title={title}
      leading={day ? <DateTile day={day} past={day < todayYmd} /> : <UndatedTile />}
      status={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm sm:justify-end">
          {waitingNames > 0 ? (
            <Badge className="bg-secondary/15 text-foreground">
              {countLabel(waitingNames, NAMES_WAITING)}
            </Badge>
          ) : null}
          {signups ? (
            <p className="font-medium tabular-nums">
              Prijavljeno: {signups.people}
              {signups.capacity === null ? null : ` od ${signups.capacity}`}
            </p>
          ) : (
            <p className="text-muted-foreground">Bez prijava</p>
          )}
        </div>
      }
    >
      <p className="text-muted-foreground text-sm wrap-anywhere">
        {day ? whenAndWhere(dates) : "Datum još nije upisan"}
      </p>
    </AdminRow>
  );
}
