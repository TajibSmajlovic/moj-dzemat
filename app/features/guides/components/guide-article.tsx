import { Phone } from "lucide-react";

import { RichText } from "#app/components/rich-text";
import type { GuidePageData } from "#app/features/guides/guides.server";
import { dateToYmd, formatYmdLong } from "#app/lib/date";
import { telHref } from "#app/lib/phone";

/** Who to call comes before the steps, because some people open a guide when they are in a hurry. */
export function GuideArticle({ guide }: { guide: Omit<GuidePageData, "slug"> }) {
  const { title, summary, contacts, body, reviewedOn } = guide;

  return (
    <article className="space-y-6 sm:space-y-8">
      <header>
        <h1 className="font-display text-foreground text-2xl leading-tight font-bold text-balance wrap-anywhere sm:text-4xl">
          {title}
        </h1>
        {summary ? (
          <p className="text-muted-foreground mt-2 text-base leading-7 text-pretty wrap-anywhere sm:text-lg">
            {summary}
          </p>
        ) : null}
      </header>

      {contacts.length > 0 ? (
        <section aria-labelledby="guide-contacts-heading">
          <h2
            id="guide-contacts-heading"
            className="text-muted-foreground mb-2 font-sans text-sm font-medium"
          >
            Koga nazvati
          </h2>
          <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-2xl border">
            {contacts.map((contact) => (
              <GuideContact key={contact.id} contact={contact} />
            ))}
          </ul>
        </section>
      ) : null}

      <RichText html={body} />

      {reviewedOn ? (
        <p className="text-muted-foreground text-sm">
          Zadnji put provjereno {formatYmdLong(dateToYmd(reviewedOn))}
        </p>
      ) : null}
    </article>
  );
}

function GuideContact({ contact }: { contact: GuidePageData["contacts"][number] }) {
  const { role, name, phone } = contact;

  if (!phone) return null;

  return (
    <li>
      <a
        href={telHref(phone)}
        className="hover:bg-muted/50 focus-visible:ring-ring flex min-h-15 items-center gap-3.5 px-4 py-3 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset"
      >
        <span className="flex min-w-0 flex-1 flex-col wrap-anywhere sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <span>
            <span className="sr-only">Nazovi: </span>
            <span className="text-foreground font-medium">{role}</span>{" "}
            {name ? <span className="text-muted-foreground text-sm">· {name}</span> : null}
          </span>
          <span className="text-primary font-medium tabular-nums sm:shrink-0">{phone}</span>
        </span>
        <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-full">
          <Phone className="size-4.5" aria-hidden="true" />
        </span>
      </a>
    </li>
  );
}
