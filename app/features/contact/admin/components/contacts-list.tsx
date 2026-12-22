import { useState } from "react";
import { Link } from "react-router";

import { Plus } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { AdminRow } from "#app/components/admin/admin-row";
import { MoveButtons, ReorderToggle, useSavedOrder } from "#app/components/admin/reorder";
import { Button } from "#app/components/ui/button";
import { VisibilityBadge } from "#app/features/contact/admin/components/visibility-badge";
import type { AdminContact } from "#app/features/contact/admin/contact-admin.server";
import { ContactIntents } from "#app/features/contact/admin/contact-intents";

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
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-md">
          <h2 id="contacts-heading" className="font-display text-xl font-semibold">
            Ljudi i brojevi
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            {contacts.length > 0
              ? "Posjetioci ih vide ovim redom. Isti brojevi stoje i u uputama, pa ih mijenjate samo ovdje."
              : "Dodajte imama, odbor ili nekog drugog koga ljudi mogu nazvati. Isti kontakt možete označiti i u uputama."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild className="min-h-11">
            <Link to={newHref} preventScrollReset>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novi kontakt
            </Link>
          </Button>
          {contacts.length > 1 ? (
            <ReorderToggle reordering={reordering} onToggle={() => setReordering(!reordering)} />
          ) : null}
        </div>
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

function summary({ name, phone, email, guides }: AdminContact): string {
  return [name, phone ?? "Nema broja", email, guides.length > 0 ? guideCount(guides.length) : null]
    .filter(Boolean)
    .join(" · ");
}

function WhereShown({ contact: { onContactPage, guides } }: { contact: AdminContact }) {
  const inGuides = guides.length > 0;

  return (
    <VisibilityBadge visible={onContactPage || inGuides}>
      {onContactPage ? "Na stranici Kontakt" : inGuides ? "Samo u uputama" : "Ne prikazuje se"}
    </VisibilityBadge>
  );
}

const GUIDE_FORMS: Partial<Record<Intl.LDMLPluralRule, string>> = { few: "upute" };

function guideCount(count: number): string {
  return `${count} ${GUIDE_FORMS[new Intl.PluralRules("bs").select(count)] ?? "uputa"}`;
}
