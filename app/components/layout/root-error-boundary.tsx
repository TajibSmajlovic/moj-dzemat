import { href, isRouteErrorResponse, Link, useLocation } from "react-router";

import { House, RefreshCw } from "lucide-react";

import { SiteLogo } from "#app/components/icons/site-logo";
import { SITE_NAME } from "#app/lib/branding";
import { isPublicPathname } from "#app/platform/view-transitions/view-transition-model";

export function RootErrorBoundary({ error }: { error: unknown }) {
  const location = useLocation();
  const offline =
    !isRouteErrorResponse(error) &&
    isPublicPathname(location.pathname) &&
    typeof document !== "undefined" &&
    !navigator.onLine;
  const ActionIcon = offline ? RefreshCw : House;
  let status = 500;
  let title = "Došlo je do greške";
  let message = "Dogodila se neočekivana greška. Pokušajte ponovo za koji trenutak.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    status = error.status;

    switch (error.status) {
      case 404: {
        {
          title = "Stranica nije pronađena";
          message = "Tražena stranica ne postoji ili je premještena.";
        }

        break;
      }
      case 403: {
        title = "Pristup odbijen";
        message = "Nemate dozvolu za pristup ovoj stranici.";
        break;
      }
      case 500: {
        title = "Interna greška servera";
        message = "Došlo je do greške na serveru. Pokušajte ponovo za koji trenutak.";
        break;
      }
    }
  } else if (offline) {
    title = "Nema internet veze";
    message = "Provjerite vezu i pokušajte ponovo otvoriti ovu stranicu.";
  } else if (import.meta.env.DEV && error instanceof Error) {
    message = error.message;
    stack = error.stack;
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-16">
      <div className="mx-auto flex max-w-md flex-col items-center gap-6 text-center">
        <p className="text-muted-foreground flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
          <SiteLogo />
          <span>{offline ? SITE_NAME : `${SITE_NAME} · ${status}`}</span>
        </p>

        <h1 className="font-display text-foreground text-3xl text-balance sm:text-4xl">{title}</h1>

        <p className="text-muted-foreground max-w-sm leading-relaxed text-balance">{message}</p>

        <Link
          to={offline ? location : href("/")}
          reloadDocument={offline}
          className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring mt-2 inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-medium shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        >
          <ActionIcon className="size-4" aria-hidden="true" />
          {offline ? "Pokušaj ponovo" : "Povratak na početnu"}
        </Link>
      </div>

      {stack ? (
        <pre className="border-border bg-card mx-auto mt-10 max-w-2xl overflow-x-auto rounded-lg border p-4 text-left text-xs shadow-sm">
          <code className="text-muted-foreground">{stack}</code>
        </pre>
      ) : null}
    </main>
  );
}
