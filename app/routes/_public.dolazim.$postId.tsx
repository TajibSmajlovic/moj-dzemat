import { data, href, Link, redirect } from "react-router";

import type { Submission, SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { ClipboardList } from "lucide-react";

import { PageMain } from "#app/components/layout/page-main";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { ShareButton } from "#app/components/share-button";
import { BackLink } from "#app/components/ui/back-link";
import { Button } from "#app/components/ui/button";
import { EventDates } from "#app/features/posts/components/event-dates";
import { eventCalendarLinks } from "#app/features/posts/post-event-calendar";
import { toPostEvents } from "#app/features/posts/post-events.server";
import { adminEventHref, postHref, signupHref } from "#app/features/posts/post-routes";
import { buildSignupPageMeta } from "#app/features/posts/post-seo";
import { AttendeeList } from "#app/features/posts/signups/components/attendee-list";
import { SignupSection } from "#app/features/posts/signups/components/signup-section";
import { rememberedTokens, rememberToken } from "#app/features/posts/signups/signup-cookie.server";
import { SignupIntents } from "#app/features/posts/signups/signup-intents";
import { SignupSchema, type SignupInput } from "#app/features/posts/signups/signup-schema";
import { toEventSignups } from "#app/features/posts/signups/signup-state.server";
import {
  requestedView,
  resolveView,
  toSignupCard,
  type RequestedView,
  type SignupCard,
} from "#app/features/posts/signups/signup-view";
import {
  addSignup,
  cancelSignup,
  changeSignup,
  getOwnSignups,
  getAttendees,
  getSignupPost,
  type SaveSignupResult,
} from "#app/features/posts/signups/signups.server";
import { NotificationOffer } from "#app/features/web-push/components/notification-offer";
import { formatPageTitle } from "#app/lib/branding";
import { getTodayYmd } from "#app/lib/date";
import { createIdFrom, requireId } from "#app/lib/id";
import { assertUnreachable, parseIntent } from "#app/lib/intent";
import { invariantResponse } from "#app/lib/invariant";
import { env } from "#app/server/env.server";
import { hasExpiredHoneypot, honeypotToken } from "#app/server/honeypot.server";
import { logger } from "#app/server/logger.server";
import { eventSignupLimiter, getClientIp } from "#app/server/rate-limit.server";

import type { Route } from "./+types/_public.dolazim.$postId";

/** Places run out and forms expire, so a refused attempt also reads the page again. */
export function shouldRevalidate() {
  return true;
}

export function headers() {
  return { "Cache-Control": "private, no-store" };
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const postId = requireId(params.postId);
  const record = await getSignupPost(postId);

  invariantResponse(record, "Događaj nije pronađen.", { status: 404 });

  const { signups: _, events: rows, ...post } = record;
  const signups = toEventSignups(record);

  if (!signups?.endsOn) return redirect(postHref(post.slug));

  const siteUrl = env().APP_URL;
  const today = getTodayYmd();
  const { state, people, endsOn } = signups;
  const { lastDay, namesPublic } = signups.settings;
  const events = toPostEvents(rows);
  const finished = state.kind === "finished";
  const [event, ...others] = events.filter(({ day }) => day >= today);
  const own = await getOwnSignups(postId, await rememberedTokens(request));

  return {
    post,
    events: events.map((event) => ({ ...event, past: event.day < today })),
    endsOn,
    // The post page offers each of several dates by its name.
    calendar: event && others.length === 0 ? eventCalendarLinks({ event, post, siteUrl }) : null,
    reminderAhead: rows.some(({ nextReminderAt }) => nextReminderAt !== null),
    // Without the capacity, because it would give away how many people come.
    settings: { lastDay, namesPublic },
    state,
    own: own.map((signup) => toSignupCard(signup)),
    attendees:
      !finished && namesPublic && people > 0
        ? { people, listed: await getAttendees(postId) }
        : null,
    requested: requestedView(url.searchParams),
    newSignup: { createId: crypto.randomUUID(), honeypot: honeypotToken() },
    siteUrl,
  };
}

/** What the page shows after an attempt, in one shape for all of them. */
type Reply = {
  requested: RequestedView;
  notice: string | null;
  result: SubmissionResult<string[]> | null;
  /** Shown from here too, for a browser that keeps no cookies. */
  saved: SignupCard | null;
};

function reply(changes: Partial<Reply> & Pick<Reply, "requested">, init?: ResponseInit) {
  return data<Reply>({ notice: null, result: null, saved: null, ...changes }, init);
}

export async function action({ request, params }: Route.ActionArgs) {
  const postId = requireId(params.postId);
  const formData = await request.formData();
  const intent = parseIntent(formData, SignupIntents);

  switch (intent) {
    case SignupIntents.Add: {
      return add(request, postId, formData);
    }
    case SignupIntents.Change: {
      return change(request, postId, formData);
    }
    case SignupIntents.Cancel: {
      const id = requireId(formData.get("id"));

      await cancelSignup({ id, postId, tokens: await rememberedTokens(request) });
      logger.info({ postId, signupId: id }, "event sign-up cancelled");

      return reply({ requested: { kind: "cancelled" } });
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

async function add(request: Request, postId: string, formData: FormData) {
  const requested = { kind: "new" } as const;
  const expired = hasExpiredHoneypot(formData);
  const submission = parseWithZod(formData, { schema: SignupSchema });

  if (submission.status !== "success") {
    return reply({ requested, result: submission.reply() }, { status: 400 });
  }

  if (expired) {
    return reply(
      {
        requested,
        result: submission.reply(),
        notice: "Stranica je dugo bila otvorena. Provjerite podatke i pošaljite ih ponovo.",
      },
      { status: 400 },
    );
  }

  if (!eventSignupLimiter.check(getClientIp(request)).ok) {
    logger.warn({ postId }, "event sign-up rate limited");

    return reply(
      {
        requested,
        result: submission.reply(),
        notice:
          "Previše prijava iz iste mreže. Pokušajte ponovo za sat vremena ili se javite odboru džemata.",
      },
      { status: 429 },
    );
  }

  const saved = await addSignup({
    id: createIdFrom(formData),
    postId,
    values: submission.value,
  });

  invariantResponse(saved.kind !== "missing", "Događaj nije pronađen.", { status: 404 });

  return saveReply({ request, postId, requested, submission, saved });
}

async function change(request: Request, postId: string, formData: FormData) {
  const id = requireId(formData.get("id"));
  const requested = { kind: "edit", id } as const;
  const submission = parseWithZod(formData, { schema: SignupSchema });

  if (submission.status !== "success") {
    return reply({ requested, result: submission.reply() }, { status: 400 });
  }

  const saved = await changeSignup({
    id,
    postId,
    tokens: await rememberedTokens(request),
    values: submission.value,
  });

  if (saved.kind === "missing") {
    return reply({ requested, notice: "Izmjena nije sačuvana." }, { status: 404 });
  }

  return saveReply({ request, postId, requested, submission, saved });
}

async function saveReply({
  request,
  postId,
  requested,
  submission,
  saved,
}: {
  request: Request;
  postId: string;
  requested: RequestedView;
  submission: Pick<Submission<SignupInput>, "reply">;
  saved: Exclude<SaveSignupResult, { kind: "missing" }>;
}) {
  switch (saved.kind) {
    case "refused": {
      return reply(
        { requested, result: submission.reply({ fieldErrors: { people: [saved.message] } }) },
        { status: 409 },
      );
    }
    case "not-open": {
      return reply(
        { requested, notice: "Prijava nije sačuvana, jer se stanje u međuvremenu promijenilo." },
        { status: 409 },
      );
    }
    case "saved": {
      const { signup } = saved;

      logger.info(
        { postId, signupId: signup.id, people: signup.people },
        requested.kind === "new" ? "event sign-up added" : "event sign-up changed",
      );

      return reply(
        { requested: { kind: "overview" }, saved: toSignupCard(signup) },
        signup.token
          ? { headers: { "Set-Cookie": await rememberToken(request, signup.token) } }
          : undefined,
      );
    }
  }
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: formatPageTitle("Događaj nije pronađen") }];

  return buildSignupPageMeta(loaderData);
}

export default function SignupPage({ loaderData, actionData, matches }: Route.ComponentProps) {
  const { post, events, calendar, settings, state, attendees } = loaderData;
  const { isAdminLoggedIn } = matches[1].loaderData;
  const own = withSaved(loaderData.own, actionData?.saved ?? null);
  const pagePath = signupHref(post.id);

  return (
    <PageMain className="max-w-2xl space-y-6 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BackLink to={postHref(post.slug)} label="Cijela objava" className="min-h-11" />
        <div className="flex flex-wrap gap-2">
          {isAdminLoggedIn ? (
            <Button asChild variant="outline" size="sm">
              <Link to={adminEventHref(post.id)}>
                <ClipboardList className="size-4" aria-hidden="true" />
                Spisak prijava
              </Link>
            </Button>
          ) : null}
          <ShareButton path={pagePath} />
        </div>
      </div>

      <header className="space-y-3 wrap-anywhere">
        <h1 className="font-display text-foreground text-2xl leading-tight font-bold text-balance sm:text-3xl">
          {post.title}
        </h1>
        <EventDates events={events} />
        {events.length > 1 ? (
          <p className="text-muted-foreground text-sm">Jedna prijava važi za sve termine.</p>
        ) : null}
      </header>

      <SignupSection
        pagePath={pagePath}
        event={{ title: post.title, endsOn: loaderData.endsOn, calendar }}
        settings={settings}
        state={state}
        view={resolveView(actionData?.requested ?? loaderData.requested, own, state)}
        own={own}
        notice={actionData?.notice ?? null}
        lastResult={actionData?.result ?? null}
        newSignup={loaderData.newSignup}
        reminderOffer={
          loaderData.reminderAhead ? (
            <NotificationOffer category="reminders" label="Podsjeti me" />
          ) : null
        }
      />

      {attendees ? <AttendeeList {...attendees} /> : null}
    </PageMain>
  );
}

function withSaved(own: SignupCard[], saved: SignupCard | null): SignupCard[] {
  return saved && own.every(({ id }) => id !== saved.id) ? [...own, saved] : own;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <PageMain className="max-w-3xl">
      <SegmentErrorBoundary
        error={error}
        notFoundMessage="Ovaj događaj više nije objavljen. Možda je otkazan ili pomjeren, pa se za informacije javite džematu."
        backTo={href("/kontakt")}
        backLabel="Kontakt džemata"
      />
    </PageMain>
  );
}
