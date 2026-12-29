import { href, isRouteErrorResponse, Link } from "react-router";

import { AlertTriangle, ArrowLeft, FileQuestion } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { cn } from "#app/lib/cn";

type SegmentTone = "public" | "admin";

type Props = {
  error: unknown;
  /**
     Public uses the full site chrome; admin lives inside the admin
     layout. The visual difference is small (rounded panel vs flush
     card) but the tone helps keep wording in sync with the surrounding
     page.
   */
  tone?: SegmentTone;
  /** What missing content means on this page. */
  notFoundMessage?: string;
  /** Optional route the action button returns to. */
  backTo?: string;
  /** Label for the action button. */
  backLabel?: string;
  className?: string;
};

export function SegmentErrorBoundary({
  error,
  tone = "public",
  notFoundMessage = "Traženi sadržaj ne postoji ili je premješten.",
  backTo = href("/"),
  backLabel = "Povratak na početnu",
  className,
}: Props) {
  let status = 500;
  let title = "Došlo je do greške";
  let message = "Dogodila se neočekivana greška u ovom dijelu stranice.";
  let detail: string | undefined;

  if (isRouteErrorResponse(error)) {
    status = error.status;

    if (status === 404) {
      title = "Sadržaj nije pronađen";
      message = notFoundMessage;
    } else if (status === 403) {
      title = "Pristup odbijen";
      message = "Nemate dozvolu za ovaj sadržaj.";
    } else if (status >= 500) {
      title = "Greška na serveru";
      message = "Pokušajte ponovo za koji trenutak.";
    }
  } else if (import.meta.env.DEV && error instanceof Error) {
    detail = error.message;
  }

  const isNotFound = status === 404;
  const Icon = isNotFound ? FileQuestion : AlertTriangle;

  return (
    <section
      role="alert"
      aria-live="polite"
      className={cn(
        "mx-auto my-8 w-full max-w-3xl px-4",
        tone === "admin" && "my-10 sm:my-12",
        className,
      )}
    >
      <div className="border-border bg-card rounded-2xl border p-5 shadow-sm sm:p-7">
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <Icon
            className={cn("size-4", isNotFound ? "text-primary" : "text-destructive")}
            aria-hidden="true"
          />
          {isNotFound ? "Nije pronađeno" : "Greška"} · {status}
        </p>
        <h1 className="font-display text-foreground mt-2 max-w-xl text-2xl leading-tight font-semibold text-balance sm:text-3xl">
          {title}
        </h1>
        <p className="text-muted-foreground mt-3 max-w-xl leading-relaxed text-pretty">{message}</p>

        {detail ? (
          <pre className="border-border bg-muted/50 text-muted-foreground mt-5 overflow-x-auto rounded-lg border p-3 text-xs">
            <code>{detail}</code>
          </pre>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button asChild>
            <Link to={backTo}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              {backLabel}
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
