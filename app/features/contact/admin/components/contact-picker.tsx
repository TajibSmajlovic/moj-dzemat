import { useEffect, useState } from "react";
import { href, Link, useFetcher } from "react-router";

import type { SubmissionResult } from "@conform-to/react";
import { Phone, Plus } from "lucide-react";

import { EditorSheet } from "#app/components/admin/editor-sheet";
import { Button } from "#app/components/ui/button";
import { Checkbox } from "#app/components/ui/checkbox";
import { ContactForm } from "#app/features/contact/admin/components/contact-form";
import { ContactIntents } from "#app/features/contact/admin/contact-intents";
import type { ContactRecord } from "#app/features/contact/contact";

type ContactPickerProps = {
  /** The form field with the ids of the chosen contacts. */
  name: string;
  contacts: ContactRecord[];
  chosen?: string[];
  /** Who a prepared text mentions. They start chosen, and the ones not on the list can be added. */
  suggestedRoles?: string[];
};

/** Whose number the side panel asks for. */
type Edited = { contact: ContactRecord } | { role: string };

/** Who visitors of a guide should call, chosen from the contacts of the džemat. */
export function ContactPicker({
  name,
  contacts,
  chosen: saved = [],
  suggestedRoles = [],
}: ContactPickerProps) {
  const [chosen, setChosen] = useState(() => [
    ...saved,
    ...contacts
      .filter(({ phone, role }) => phone && isListed(role, suggestedRoles))
      .map(({ id }) => id),
  ]);
  const [edited, setEdited] = useState<Edited | null>(null);
  const listedRoles = contacts.map(({ role }) => role);
  const missingRoles = suggestedRoles.filter((role) => !isListed(role, listedRoles));
  const close = () => setEdited(null);

  return (
    <section aria-label="Koga nazvati" className="border-border space-y-4 rounded-md border p-4">
      <header className="flex items-center justify-between gap-3">
        <h2 className="font-display flex items-center gap-2 text-sm font-semibold">
          <Phone className="text-primary h-4 w-4" aria-hidden="true" />
          Koga nazvati
        </h2>
        <span className="text-muted-foreground text-xs">nije obavezno</span>
      </header>
      <p className="text-muted-foreground text-xs leading-5">
        Označite koga posjetilac treba nazvati. Brojevi stoje iznad upute i pozivaju se dodirom.
        Mijenjate ih na stranici{" "}
        <Link to={href("/admin/kontakt")} className="text-primary font-medium hover:underline">
          Kontakt
        </Link>
        , za sve upute odjednom.
      </p>

      {contacts.length > 0 || missingRoles.length > 0 ? (
        <ul className="divide-border divide-y rounded-xl border">
          {contacts.map((contact) =>
            contact.phone ? (
              <li key={contact.id}>
                <label className="hover:bg-muted/40 grid min-h-14 cursor-pointer grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-3 px-3.5 py-2.5 transition-colors sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                  <Checkbox
                    className="row-span-2 sm:row-span-1"
                    name={name}
                    value={contact.id}
                    checked={chosen.includes(contact.id)}
                    onCheckedChange={(checked) =>
                      setChosen((ids) =>
                        checked === true
                          ? [...ids, contact.id]
                          : ids.filter((id) => id !== contact.id),
                      )
                    }
                  />
                  <Who role={contact.role} detail={contact.name} />
                  <span className="text-muted-foreground text-sm tabular-nums">
                    {contact.phone}
                  </span>
                </label>
              </li>
            ) : (
              <UnreachableRow
                key={contact.id}
                role={contact.role}
                detail="Nema broja"
                action="Dodaj broj"
                onAdd={() => setEdited({ contact })}
              />
            ),
          )}
          {missingRoles.map((role) => (
            <UnreachableRow
              key={role}
              role={role}
              detail="Nije na listi"
              action="Dodaj"
              onAdd={() => setEdited({ role })}
            />
          ))}
        </ul>
      ) : null}

      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={() => setEdited({ role: "" })}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Novi kontakt
      </Button>

      {/* React passes a submit in the panel on to the guide's form, which would save the guide. */}
      <div onSubmit={(event) => event.stopPropagation()}>
        <EditorSheet
          open={edited !== null}
          onClose={close}
          title={edited && "contact" in edited ? "Dodaj broj" : "Novi kontakt"}
          description="Uputa koju pišete ostaje otvorena."
        >
          {edited ? (
            <ContactFormInPlace
              edited={edited}
              onCancel={close}
              onSaved={(id) => {
                setChosen((ids) => [...new Set([...ids, id])]);
                close();
              }}
            />
          ) : null}
        </EditorSheet>
      </div>
    </section>
  );
}

function isListed(role: string, roles: string[]): boolean {
  return roles.some((listed) => listed.toLocaleLowerCase("bs") === role.toLocaleLowerCase("bs"));
}

function Who({ role, detail }: { role: string; detail: string | null }) {
  return (
    <span className="min-w-0 text-sm wrap-anywhere">
      <span className="text-foreground block font-medium">{role}</span>
      {detail ? <span className="text-muted-foreground block">{detail}</span> : null}
    </span>
  );
}

function UnreachableRow({
  role,
  detail,
  action,
  onAdd,
}: {
  role: string;
  detail: string;
  action: string;
  onAdd: VoidFunction;
}) {
  return (
    <li className="flex min-h-14 items-center justify-between gap-3 py-2 pr-2 pl-3.5">
      <Who role={role} detail={detail} />
      <Button
        type="button"
        variant="ghost"
        className="text-primary min-h-11"
        aria-label={`${action}: ${role}`}
        onClick={onAdd}
      >
        {action}
      </Button>
    </li>
  );
}

function ContactFormInPlace({
  edited,
  onCancel,
  onSaved,
}: {
  edited: Edited;
  onCancel: VoidFunction;
  onSaved: (id: string) => void;
}) {
  const fetcher = useFetcher<{ result?: SubmissionResult<string[]>; contactId?: string }>();
  // The list has the contact once the page has loaded again.
  const savedId = fetcher.state === "idle" ? fetcher.data?.contactId : undefined;

  useEffect(() => {
    if (savedId) onSaved(savedId);
  }, [savedId, onSaved]);

  return (
    <ContactForm
      Form={fetcher.Form}
      action={href("/admin/kontakt")}
      {...("contact" in edited ? { contact: edited.contact } : { initial: { role: edited.role } })}
      intent={ContactIntents.SaveFromGuide}
      phoneRequired
      startWithPhone={"contact" in edited || edited.role !== ""}
      lastResult={fetcher.data?.result ?? null}
      submitting={fetcher.state !== "idle"}
      onCancel={onCancel}
    />
  );
}
