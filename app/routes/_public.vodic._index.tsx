import { useEffect, useRef, useState, type ComponentProps } from "react";
import { data, href, Link, redirect } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";
import { ChevronDown, MessageCircleQuestion } from "lucide-react";
import { motion } from "motion/react";

import { EmptyState } from "#app/components/empty-state";
import { PageMain } from "#app/components/layout/page-main";
import { Button } from "#app/components/ui/button";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "#app/components/ui/sheet";
import { GuideList } from "#app/features/guides/components/guide-list";
import { getPublicGuides } from "#app/features/guides/guides.server";
import { QaAccordion } from "#app/features/qa/components/qa-accordion";
import { QaPageJsonLd } from "#app/features/qa/components/qa-page-json-ld";
import { QaQuestionForm } from "#app/features/qa/components/qa-question-form";
import { ASK_QUESTION_HASH, qaListHref, QUESTIONS_HASH } from "#app/features/qa/qa-routes";
import { QaSubmitSchema } from "#app/features/qa/qa-schema";
import {
  QA_PAGE_SIZE,
  countPublicAnsweredQuestions,
  getPublicAnsweredQuestions,
} from "#app/features/qa/qa.server";
import { formatPageTitle } from "#app/lib/branding";
import { cn } from "#app/lib/cn";
import { sectionReveal, softFade, useEntranceMotion } from "#app/lib/motion";
import { getLoadMorePaginationState, parsePageParam } from "#app/lib/pagination";
import { getRootSiteUrl } from "#app/lib/root-loader-data";
import {
  ROBOTS_MAX_IMAGE_PREVIEW_LARGE,
  buildPublicPageMeta,
  DEFAULT_SOCIAL_IMAGE,
  getDefaultSocialImageUrl,
} from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";
import { useKeyboardHeight } from "#app/platform/keyboard-height";
import { useSuppressPublicRouteMotion } from "#app/platform/view-transitions/public-view-transition-provider";
import { prisma } from "#app/server/db.server";
import { assertHoneypot, honeypotToken } from "#app/server/honeypot.server";
import { logger } from "#app/server/logger.server";
import { getClientIp, qaQuestionLimiter } from "#app/server/rate-limit.server";

import type { Route } from "./+types/_public.vodic._index";

const QUESTIONS = {
  title: "Pitanja i odgovori",
  description: "Odgovori na pitanja koja su postavile džematlije.",
};
const GUIDES = {
  title: "Vodič",
  description: "Kome se javiti i šta pripremiti, korak po korak.",
};
const ASK_NOTE = "Ne tražimo ime ni e-mail. Pitanje je javno tek kad na njega odgovorimo.";

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const siteUrl = getRootSiteUrl(matches);
  // Without a published guide the page holds only questions, so it carries their name.
  const { title, description } = loaderData?.guides.length ? GUIDES : QUESTIONS;
  const page = loaderData?.pagination.totalPages ? loaderData.pagination.page : 1;
  const canonical = absoluteUrl(siteUrl, qaListHref({ page }));

  return buildPublicPageMeta({
    title: formatPageTitle(title),
    description,
    canonical,
    imageUrl: getDefaultSocialImageUrl(siteUrl),
    imageAlt: DEFAULT_SOCIAL_IMAGE.alt,
    robots: ROBOTS_MAX_IMAGE_PREVIEW_LARGE,
  });
}

export async function loader({ url }: Route.LoaderArgs) {
  const page = parsePageParam(url.searchParams.get("page"));
  const totalQuestions = await countPublicAnsweredQuestions();
  const pagination = getLoadMorePaginationState({
    page,
    pageSize: QA_PAGE_SIZE,
    totalItems: totalQuestions,
  });

  if (pagination.totalPages > 0 && page > pagination.totalPages) {
    return redirect(qaListHref({ page: pagination.totalPages }));
  }

  const [guides, questions] = await Promise.all([
    getPublicGuides(),
    totalQuestions > 0 ? getPublicAnsweredQuestions({ take: pagination.take }) : [],
  ]);

  return { guides, honeypot: honeypotToken(), questions, pagination };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();

  assertHoneypot(formData);

  const ip = getClientIp(request);
  const limit = qaQuestionLimiter.check(ip);

  if (!limit.ok) {
    logger.warn("qa submission rate limited");

    return data({ result: null, ok: false, rateLimited: true } as const, { status: 429 });
  }

  const submission = parseWithZod(formData, { schema: QaSubmitSchema });

  if (submission.status !== "success") {
    return data({ result: submission.reply(), ok: false, rateLimited: false } as const, {
      status: 400,
    });
  }

  await prisma.question.create({
    data: { question: submission.value.question },
  });

  logger.info({ ip, length: submission.value.question.length }, "qa question submitted");

  return redirect(href("/pitanja-i-odgovori/hvala"), { status: 303 });
}

export default function GuidesAndQuestionsPage({ actionData, loaderData }: Route.ComponentProps) {
  const { guides, questions, pagination } = loaderData;
  const hasGuides = guides.length > 0;
  const [mobileFormOpen, setMobileFormOpen] = useMobileForm(actionData);
  const suppressRouteMotion = useSuppressPublicRouteMotion();
  const softFadeMotion = useEntranceMotion(softFade, suppressRouteMotion);
  const sectionRevealMotion = useEntranceMotion(sectionReveal, suppressRouteMotion);
  const form = {
    honeypot: loaderData.honeypot,
    lastResult: actionData?.result ?? null,
    rateLimited: actionData?.rateLimited ?? false,
  };

  return (
    <>
      <QaPageJsonLd items={questions} />

      <Sheet open={mobileFormOpen} onOpenChange={setMobileFormOpen}>
        <PageMain>
          {hasGuides ? (
            <motion.section
              {...softFadeMotion}
              aria-labelledby="guides-heading"
              className="mb-10 space-y-5 sm:mb-12"
            >
              <div className="space-y-1">
                <h1
                  id="guides-heading"
                  className="font-display text-foreground text-2xl font-semibold sm:text-3xl"
                >
                  {GUIDES.title}
                </h1>
                <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed sm:text-base">
                  {GUIDES.description}
                </p>
              </div>
              <GuideList guides={guides} />
            </motion.section>
          ) : null}

          <div className="grid grid-cols-1 gap-8 wrap-anywhere lg:grid-cols-[minmax(0,1fr)_minmax(340px,380px)] lg:items-start">
            <motion.section
              {...softFadeMotion}
              id={QUESTIONS_HASH}
              className="scroll-mt-32 space-y-6"
            >
              <QaIntro belowGuides={hasGuides} />
              {questions.length > 0 ? (
                <AnsweredQuestions questions={questions} pagination={pagination} />
              ) : (
                <NoAnsweredQuestions />
              )}
            </motion.section>

            <motion.aside
              {...sectionRevealMotion}
              id={ASK_QUESTION_HASH}
              className="border-border/70 bg-card hidden max-h-[calc(100svh-9rem)] scroll-mt-32 overflow-y-auto rounded-lg border p-4 shadow-sm sm:p-5 lg:sticky lg:top-32 lg:block"
            >
              <div className="mb-4 space-y-1.5">
                <h2 className="font-display text-foreground text-xl leading-tight font-semibold">
                  Postavite pitanje
                </h2>
                <p className="text-muted-foreground text-sm leading-6">{ASK_NOTE}</p>
              </div>

              <QaQuestionForm {...form} />
            </motion.aside>
          </div>
        </PageMain>

        <QuestionSheet form={form} />
      </Sheet>
    </>
  );
}

/** Opens the question form on a phone for a link to it, or after a rejected question. */
function useMobileForm(actionData: Route.ComponentProps["actionData"]) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const shouldOpen =
      location.hash === `#${ASK_QUESTION_HASH}` || Boolean(actionData && !actionData.ok);
    const isMobile = matchMedia("(max-width: 1023px)").matches;

    if (!shouldOpen || !isMobile) return;

    const frame = requestAnimationFrame(() => setOpen(true));

    return () => cancelAnimationFrame(frame);
  }, [actionData]);

  return [open, setOpen] as const;
}

function QaIntro({ belowGuides }: { belowGuides: boolean }) {
  const Heading = belowGuides ? "h2" : "h1";

  return (
    <div className="space-y-2">
      <Heading
        className={cn(
          "font-display text-foreground leading-tight font-semibold text-balance",
          belowGuides ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl",
        )}
      >
        {QUESTIONS.title}
      </Heading>
      <p className="text-muted-foreground max-w-2xl text-sm leading-6 sm:text-base sm:leading-7">
        {QUESTIONS.description}
      </p>
    </div>
  );
}

function AnsweredQuestions({
  questions,
  pagination,
}: Pick<Route.ComponentProps["loaderData"], "questions" | "pagination">) {
  return (
    <section
      aria-label="Odgovorena pitanja"
      className="space-y-5 [&:has(:focus-visible)_.sticky:not(:focus-within)]:static"
    >
      <QaAccordion questions={questions} />

      {pagination.hasNextPage ? (
        <div className="flex justify-center pt-1">
          <Button asChild size="lg" className="rounded-full px-6 shadow-sm">
            <Link
              to={qaListHref({ page: pagination.page + 1 })}
              preventScrollReset
              prefetch="intent"
            >
              Učitaj još
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : null}
      <div className="sticky bottom-[calc(var(--public-bar)+0.75rem)] z-30 flex justify-center lg:hidden">
        <AskButton />
      </div>
    </section>
  );
}

function NoAnsweredQuestions() {
  return (
    <EmptyState
      icon={MessageCircleQuestion}
      heading="Još nema odgovorenih pitanja"
      description="Budite prvi koji će postaviti pitanje. Objavljujemo ga zajedno s odgovorom."
      action={<AskButton />}
    />
  );
}

function AskButton() {
  return (
    <SheetTrigger asChild>
      <Button
        type="button"
        size="lg"
        className="mt-4 h-auto min-h-12 w-full max-w-md rounded-full whitespace-normal shadow-sm lg:hidden"
      >
        <MessageCircleQuestion className="size-4" aria-hidden="true" />
        Postavi pitanje
      </Button>
    </SheetTrigger>
  );
}

function QuestionSheet({ form }: { form: ComponentProps<typeof QaQuestionForm> }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const keyboardHeight = useKeyboardHeight();

  return (
    <SheetContent
      side="bottom"
      className="gap-0 overflow-y-auto rounded-t-2xl p-0 max-sm:top-2 sm:max-h-[92dvh]"
      onOpenAutoFocus={(e) => {
        e.preventDefault();
        titleRef.current?.focus();
      }}
    >
      <SheetHeader className="border-border border-b px-5 py-4 text-left">
        <SheetTitle
          ref={titleRef}
          tabIndex={-1}
          className="font-display text-xl outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
        >
          Postavite pitanje
        </SheetTitle>
        <SheetDescription>{ASK_NOTE}</SheetDescription>
      </SheetHeader>
      <div className="flex grow flex-col px-5 py-4">
        <QaQuestionForm formId="qa-submit-form-mobile" {...form} />
      </div>
      {/* Keeps the send button above the keyboard. The panel already leaves room for the system buttons.
          A wider screen has the panel at the bottom, where the browser moves it. */}
      <div
        className="shrink-0 sm:hidden"
        style={{ height: `calc(${keyboardHeight}px - env(safe-area-inset-bottom))` }}
      />
    </SheetContent>
  );
}
