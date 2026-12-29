import { useState } from "react";
import { Link } from "react-router";

import { Plus } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { AdminRow } from "#app/components/admin/admin-row";
import { ExceptionBadge } from "#app/components/admin/exception-badge";
import { MoveButtons, ReorderToggle, useSavedOrder } from "#app/components/admin/reorder";
import { Button } from "#app/components/ui/button";
import type { AdminContact } from "#app/features/contact/admin/contact-admin.server";
import { ContactIntents } from "#app/features/contact/admin/contact-intents";
import { countLabel } from "#app/lib/plural";

type ContactsListProps = {
  contacts: AdminContact[];
  newHref: string;
  editHref: (id: string) => string;
};

export function ContactsList({ contacts, newHref, editHref }: ContactsListProps) {
  const [reordering, setReordering] = useState(false);
  const { ordered, exchange } = useSavedOrder(contacts, ContactIntents.Reorder);

  return (
    <section aria-labelledby="contacts-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="contacts-heading" className="font-display text-xl font-semibold">
          Ljudi i brojevi
        </h2>
        <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:grow">
          {contacts.length > 1 ? (
            <ReorderToggle reordering={reordering} onToggle={() => setReordering(!reordering)} />
          ) : null}
          <Button asChild className="min-h-11">
            <Link to={newHref} preventScrollReset>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novi kontakt
            </Link>
          </Button>
        </div>
        <p className="text-muted-foreground w-full text-sm">
          {contacts.length > 0
            ? "Posjetioci ih vide ovim redom. Broj koji ovdje promijenite mijenja se i u uputama i na projektima."
            : "Dodajte imama, odbor ili nekog drugog koga ljudi mogu nazvati."}
        </p>
      </div>

      {contacts.length > 0 ? (
        <AdminPanel>
          <ol className="divide-border divide-y">
            {ordered.map((contact, index) => (
              <AdminRow
                key={contact.id}
                to={editHref(contact.id)}
                title={contact.role}
                controls={
                  reordering ? (
                    <MoveButtons
                      name={contact.role}
                      index={index}
                      count={ordered.length}
                      exchange={exchange}
                    />
                  ) : null
                }
                status={<WhereShown contact={contact} />}
              >
                <p className="text-muted-foreground mt-0.5 text-sm wrap-anywhere tabular-nums">
                  {summary(contact)}
                </p>
              </AdminRow>
            ))}
          </ol>
        </AdminPanel>
      ) : null}
    </section>
  );
}

function summary({ name, phone, email, guides, donations }: AdminContact): string {
  return [
    name,
    phone ?? "Nema broja",
    email,
    guides.length > 0 ? countLabel(guides.length, GUIDES) : null,
    donations.length > 0 ? countLabel(donations.length, PROJECTS) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The contact page is where a contact belongs, so only the exceptions say where it is. */
function WhereShown({ contact: { onContactPage, guides, donations } }: { contact: AdminContact }) {
  if (onContactPage) return null;

  const elsewhere = [
    guides.length > 0 ? "u uputama" : null,
    donations.length > 0 ? "na projektima" : null,
  ].filter((place) => place !== null);

  return (
    <ExceptionBadge>
      {elsewhere.length > 0 ? `Samo ${elsewhere.join(" i ")}` : "Ne prikazuje se"}
    </ExceptionBadge>
  );
}

const GUIDES = { one: "uputa", few: "upute", other: "uputa" };
const PROJECTS = { one: "projekat", few: "projekta", other: "projekata" };
