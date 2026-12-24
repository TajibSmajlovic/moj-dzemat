import type { ReactNode } from "react";

import { Users } from "lucide-react";

import { CalendarMenu } from "#app/components/calendar-menu";
import { Button } from "#app/components/ui/button";
import { ButtonRow } from "#app/features/posts/components/button-row";
import { EventDates } from "#app/features/posts/components/event-dates";
import { eventTimeLabel, type PostEvent } from "#app/features/posts/post-event";
import {
  lastDayLabel,
  peopleLabel,
  placesLeftLabel,
  SIGNUP_STATE_LABEL,
  type SignupState,
} from "#app/features/posts/signups/signup";
import { ATTENDEES_SECTION_ID } from "#app/features/posts/signups/signup-view";
import type { CalendarLinks } from "#app/lib/calendar-entry";
import { formatYmdWithWeekday } from "#app/lib/date";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

export type SignupEntrance = {
  state: SignupState;
  /** The last day to sign up. */
  lastDay: string;
  /** How many people come, or 0 when the event does not show that to visitors. */
  attending: number;
  /** `null` in the preview of a post that is not public yet. */
  href: string | null;
};

export type PostEventView = PostEvent & {
  past: boolean;
  /** Subscribers will still be reminded of it. */
  reminderAhead: boolean;
  /** `null` when there is nothing to save: the event has passed or is not public. */
  calendar: CalendarLinks | null;
};

export type PostEventsProps = {
  events: PostEventView[];
  /** `null` when the event takes no sign-ups or has passed. */
  signup: SignupEntrance | null;
};

/** When and where, and right below it what a visitor can do about it. */
export function PostEvents({
  events,
  signup,
  reminderOffer,
}: PostEventsProps & {
  /** Shown while subscribers will still be reminded of one of the events. */
  reminderOffer?: ReactNode;
}) {
  const [first, ...others] = events;

  if (!first) return null;

  const several = others.length > 0;
  const reminder = events.some(({ past, reminderAhead }) => !past && reminderAhead)
    ? reminderOffer
    : null;

  return (
    <section aria-label="Termini" className="mb-6 space-y-4 wrap-anywhere">
      <EventDates
        events={events}
        renderAction={
          several ? (event) => <SaveToCalendar event={event} variant="compact" /> : undefined
        }
      />
      {signup ? <SignupFacts signup={signup} coversSeveral={several} /> : null}
      {signup || reminder || (!several && first.calendar) ? (
        <ButtonRow>
          {signup ? <SignupLinks signup={signup} /> : null}
          {several ? null : <SaveToCalendar event={first} variant="outline" />}
          {reminder}
        </ButtonRow>
      ) : null}
    </section>
  );
}

/** A post can have two events on one day, so the day alone does not say which. */
function whenLabel({ day, time }: PostEvent): string {
  return [formatYmdWithWeekday(day), eventTimeLabel(time)].filter(Boolean).join(" · ");
}

function SaveToCalendar({
  event,
  variant,
}: {
  event: PostEventView;
  variant: "outline" | "compact";
}) {
  return event.calendar ? (
    <CalendarMenu eventName={whenLabel(event)} links={event.calendar} variant={variant} />
  ) : null;
}

function SignupFacts({
  signup: { state, lastDay, attending },
  coversSeveral,
}: {
  signup: SignupEntrance;
  /** The event has several dates, and one sign-up is for all of them. */
  coversSeveral: boolean;
}) {
  const counts = [
    attending > 0 ? `Prijavljeno: ${peopleLabel(attending)}` : null,
    placesLeftLabel(state),
  ].filter(Boolean);

  return (
    <div className="space-y-0.5 text-sm">
      {counts.length > 0 ? <p className="font-medium">{counts.join(" · ")}</p> : null}
      <p className="text-muted-foreground">
        {state.kind === "open" ? lastDayLabel(lastDay) : `${SIGNUP_STATE_LABEL[state.kind]}.`}
      </p>
      {coversSeveral ? (
        <p className="text-muted-foreground">Jedna prijava važi za sve termine.</p>
      ) : null}
    </div>
  );
}

const DOLAZIM_CLASS_NAME = "min-h-12 basis-full! @lg:min-h-11 @lg:min-w-40 @lg:basis-auto!";

/** The way in stays when nobody new can sign up, for those who want to cancel. */
function SignupLinks({ signup: { state, attending, href } }: { signup: SignupEntrance }) {
  const open = state.kind === "open";

  if (!href) {
    return open ? (
      <Button type="button" disabled className={DOLAZIM_CLASS_NAME}>
        Dolazim
      </Button>
    ) : null;
  }

  return (
    <>
      {open ? (
        <Button asChild className={DOLAZIM_CLASS_NAME}>
          <PublicTransitionLink to={href}>Dolazim</PublicTransitionLink>
        </Button>
      ) : (
        <Button asChild variant="outline" className="min-h-11">
          <PublicTransitionLink to={href}>Vaša prijava</PublicTransitionLink>
        </Button>
      )}
      {attending > 0 ? (
        <Button asChild variant="outline" className="min-h-11">
          <PublicTransitionLink to={`${href}#${ATTENDEES_SECTION_ID}`}>
            <Users aria-hidden="true" />
            Ko dolazi
          </PublicTransitionLink>
        </Button>
      ) : null}
    </>
  );
}
