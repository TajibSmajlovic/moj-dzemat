import { useEffect, useRef, type ReactNode } from "react";
import { Form, href, Link, useNavigation } from "react-router";

import type { SubmissionResult } from "@conform-to/react";
import { ChevronDown, UserPlus } from "lucide-react";

import { CalendarMenu } from "#app/components/calendar-menu";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { Badge } from "#app/components/ui/badge";
import { Button } from "#app/components/ui/button";
import { ButtonRow } from "#app/features/posts/components/button-row";
import { SignupCards } from "#app/features/posts/signups/components/signup-cards";
import { SignupForm } from "#app/features/posts/signups/components/signup-form";
import {
  lastDayLabel,
  mostPeople,
  peopleLabel,
  placesLeftLabel,
  SIGNUP_STATE_LABEL,
  signupsDeletedOn,
  type SignupSettings,
  type SignupState,
} from "#app/features/posts/signups/signup";
import { SignupIntents } from "#app/features/posts/signups/signup-intents";
import {
  SIGNUP_SECTION_ID,
  viewHref,
  type SignupCard,
  type SignupView,
} from "#app/features/posts/signups/signup-view";
import type { CalendarLinks } from "#app/lib/calendar-entry";
import { formatYmdDayMonthGenitive } from "#app/lib/date";
import type { HoneypotToken } from "#app/lib/honeypot";
import { IntentInput, isSubmittingIntent } from "#app/lib/intent";

type SignupSectionProps = {
  /** The page's own address without a view. */
  pagePath: string;
  event: { title: string; endsOn: string; calendar: CalendarLinks | null };
  settings: Pick<SignupSettings, "lastDay" | "namesPublic">;
  state: SignupState;
  view: SignupView;
  own: SignupCard[];
  /** Why the last attempt did not work. */
  notice: string | null;
  lastResult: SubmissionResult<string[]> | null;
  newSignup: { createId: string; honeypot: HoneypotToken };
  reminderOffer: ReactNode;
};

/** The part of the page about signing up: the form, or what this browser already sent. */
export function SignupSection(props: SignupSectionProps) {
  const { view, notice, lastResult } = props;
  const viewKey = "signup" in view ? `${view.kind}-${view.signup.id}` : view.kind;
  const placesLeft = placesLeftLabel(props.state);
  const headingRef = useFocusOnAnswer(viewKey, notice ? lastResult : null);

  return (
    <section
      id={SIGNUP_SECTION_ID}
      aria-labelledby="signup-heading"
      className="border-border/70 bg-card scroll-mt-32 space-y-5 rounded-2xl border p-4 wrap-anywhere shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2
          ref={headingRef}
          id="signup-heading"
          tabIndex={-1}
          className="font-display text-xl font-semibold outline-none sm:text-2xl"
        >
          {headingOf(props)}
        </h2>
        {placesLeft && view.kind === "new" ? (
          <Badge className="bg-primary/10 text-primary">{placesLeft}</Badge>
        ) : null}
      </div>
      {notice ? (
        <Alert variant="warning">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}
      <ViewContent {...props} />
    </section>
  );
}

/**
   Brings the answer to someone who pressed a button further down: a new view,
   or the reason above a form that stayed. Each refusal is a new object, so the
   same reason is shown again when it comes again.
 */
function useFocusOnAnswer(viewKey: string, refusal: SubmissionResult<string[]> | null) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownRef = useRef({ viewKey, refusal });

  useEffect(() => {
    const shown = shownRef.current;
    const newRefusal = refusal !== null && refusal !== shown.refusal;

    shownRef.current = { viewKey, refusal };
    if (!newRefusal && viewKey === shown.viewKey) return;

    headingRef.current?.closest("section")?.scrollIntoView({ block: "start" });
    headingRef.current?.focus({ preventScroll: true });
  }, [viewKey, refusal]);

  return headingRef;
}

function headingOf({ view, own, state }: SignupSectionProps): string {
  switch (view.kind) {
    case "new": {
      return own.length > 0 ? "Prijavite još nekoga" : "Prijavite dolazak";
    }
    case "edit": {
      return "Izmijenite prijavu";
    }
    case "cancel": {
      return "Otkazati prijavu?";
    }
    case "cancelled": {
      return "Prijava je otkazana";
    }
    case "lost": {
      return "Prijava nije pronađena";
    }
    case "overview": {
      return own.length > 0 && state.kind !== "finished"
        ? "Prijavljeni ste"
        : SIGNUP_STATE_LABEL[state.kind];
    }
  }
}

function ViewContent(props: SignupSectionProps) {
  const { pagePath, settings, state, view, own, lastResult, newSignup } = props;
  const { namesPublic } = settings;

  switch (view.kind) {
    case "new": {
      return (
        <>
          <p className="text-muted-foreground text-sm">{lastDayLabel(settings.lastDay)}</p>
          <SignupForm
            // A form for the next person starts empty.
            key={own.length}
            action={pagePath}
            lastResult={lastResult}
            most={mostPeople(state)}
            namesPublic={namesPublic}
            newSignup={{ ...newSignup, another: own.length > 0 }}
          />
          {own.length === 0 ? <SignedUpElsewhere /> : null}
        </>
      );
    }
    case "edit": {
      return (
        <SignupForm
          action={pagePath}
          lastResult={lastResult}
          most={mostPeople(state, view.signup.people)}
          namesPublic={namesPublic}
          signup={view.signup}
        />
      );
    }
    case "cancel": {
      return <CancelForm action={pagePath} signup={view.signup} />;
    }
    case "cancelled": {
      return <Gone others={own.length > 0}>Hvala što ste javili.</Gone>;
    }
    case "lost": {
      return (
        <Gone others={own.length > 0}>
          Možda je otkazana, ili je ovaj preglednik više ne pamti.
        </Gone>
      );
    }
    case "overview": {
      return <Overview {...props} />;
    }
  }
}

/** Says what became of a sign-up and leads back to the others or to the form. */
function Gone({ others, children }: { others: boolean; children: ReactNode }) {
  return (
    <>
      <p className="text-muted-foreground text-sm">{children}</p>
      <ButtonRow>
        <Button asChild variant="outline" className="min-h-11">
          <Link to={viewHref({ kind: "overview" })}>
            {others ? "Pogledaj ostale prijave" : "Nazad na prijavu"}
          </Link>
        </Button>
      </ButtonRow>
    </>
  );
}

function Overview({ event, settings, state, own, reminderOffer }: SignupSectionProps) {
  if (state.kind === "finished") {
    return own.length > 0 ? (
      <p className="text-muted-foreground text-sm">
        Vašu prijavu brišemo {formatYmdDayMonthGenitive(signupsDeletedOn(event.endsOn))}.
      </p>
    ) : null;
  }

  if (own.length === 0) return <NotOpen state={state} />;

  return (
    <>
      <SignupCards signups={own} namesPublic={settings.namesPublic} />
      <p className="text-muted-foreground text-sm text-pretty">
        Ovaj preglednik pamti vašu prijavu. Na drugom telefonu je otvara samo link koji pošaljete
        sebi. Ne dijelite ga, jer ko ga ima može mijenjati prijavu.
      </p>
      {state.kind === "open" ? null : (
        <p className="text-sm font-medium">{SIGNUP_STATE_LABEL[state.kind]}.</p>
      )}
      <ButtonRow>
        {state.kind === "open" ? (
          <Button asChild variant="outline" className="min-h-11">
            <Link to={viewHref({ kind: "new" })}>
              <UserPlus className="size-4" aria-hidden="true" />
              Prijavi još nekoga
            </Link>
          </Button>
        ) : null}
        {event.calendar ? (
          <CalendarMenu eventName={event.title} links={event.calendar} variant="outline" />
        ) : null}
        {reminderOffer}
      </ButtonRow>
    </>
  );
}

/** Only the browser that signed up knows about it, so another one offers the form again. */
function SignedUpElsewhere() {
  return (
    <details className="group/elsewhere border-border/60 border-t pt-2 text-sm">
      <summary className="text-primary focus-visible:ring-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-sm font-medium focus:outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
        Već ste prijavljeni s drugog uređaja?
        <ChevronDown
          className="size-4 shrink-0 transition-transform group-open/elsewhere:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </summary>
      <p className="text-muted-foreground pt-1 text-pretty">
        Prijavu mijenjate ili otkazujete na tom uređaju, ili preko linka koji ste poslali sebi. Ako
        ne možete, javite se odboru džemata.
      </p>
    </details>
  );
}

function NotOpen({ state }: { state: SignupState }) {
  return (
    <>
      <p className="text-muted-foreground text-sm text-pretty">
        {state.kind === "full"
          ? "Ako neko otkaže, prijava će se ovdje ponovo otvoriti. Možete se javiti i odboru džemata."
          : "Ako ipak želite doći, javite se odboru džemata."}
      </p>
      <ButtonRow>
        <Button asChild variant="outline" className="min-h-11">
          <Link to={href("/kontakt")}>Kontakt džemata</Link>
        </Button>
      </ButtonRow>
    </>
  );
}

function CancelForm({ action, signup }: { action: string; signup: SignupCard }) {
  const submitting = isSubmittingIntent(useNavigation(), SignupIntents.Cancel);

  return (
    <Form method="post" action={action} className="space-y-5">
      <IntentInput intent={SignupIntents.Cancel} />
      <input type="hidden" name="id" value={signup.id} />
      <p>
        <span className="font-semibold">{signup.name}</span>, {peopleLabel(signup.people)}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="submit"
          variant="destructive"
          size="lg"
          className="min-h-12"
          disabled={submitting}
        >
          Otkaži prijavu
        </Button>
        <Button asChild variant="outline" size="lg" className="min-h-12">
          <Link to={viewHref({ kind: "overview" })}>Ne, dolazim</Link>
        </Button>
      </div>
    </Form>
  );
}
