import { useEffect, useRef, useState } from "react";
import { href, useFetcher } from "react-router";

import type { SubmissionResult } from "@conform-to/react";
import { Plus } from "lucide-react";

import { EditorDialog } from "#app/components/admin/editor-dialog";
import { Button } from "#app/components/ui/button";
import { Checkbox } from "#app/components/ui/checkbox";
import { ContactForm } from "#app/features/contact/admin/components/contact-form";
import { ContactIntents } from "#app/features/contact/admin/contact-intents";
import type { ContactRecord } from "#app/features/contact/contact";

type ContactPickerProps = {
  /** The form field with the ids of the chosen contacts. */
  name: string;
  contacts: (ContactRecord | Pick<ContactRecord, "id" | "name" | "role" | "phone">)[];
  canEdit: boolean;
  chosen?: string[];
  /** Whether a choice replaces the one before it. */
  single?: boolean;
  /** Who a prepared text mentions. They start chosen, and the ones not on the list can be added. */
  suggestedRoles?: string[];
};

/** Whose number the dialog asks for. */
type Edited = { contact: ContactRecord } | { role: string };

/** Chooses from the contacts of the džemat. A missing person or number is added in place. */
export function ContactPicker({
  name,
  canEdit,
  contacts,
  chosen: saved = [],
  single = false,
  suggestedRoles = [],
}: ContactPickerProps) {
  const [chosen, setChosen] = useState(() => [
    ...saved,
    ...contacts
      .filter(({ phone, role }) => phone && isListed(role, suggestedRoles))
      .map(({ id }) => id),
  ]);
  const [edited, setEdited] = useState<Edited | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listedRoles = contacts.map(({ role }) => role);
  const missingRoles = canEdit ? suggestedRoles.filter((role) => !isListed(role, listedRoles)) : [];
  const close = () => setEdited(null);
  const choose = (id: string) => setChosen((ids) => (single ? [id] : [...new Set([...ids, id])]));

  // Nobody clicked the contact that was just added, so the form has not heard of the choice.
  useEffect(() => {
    if (!addedId) return;

    listRef.current
      ?.querySelector(`input[value="${CSS.escape(addedId)}"]`)
      ?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [addedId]);

  return (
    <div className="space-y-3">
      {contacts.length > 0 || missingRoles.length > 0 ? (
        <ul ref={listRef} className="divide-border divide-y overflow-clip rounded-md border">
          {contacts.map((contact) =>
            contact.phone ? (
              <li key={contact.id}>
                <label className="hover:bg-muted/40 grid min-h-14 cursor-pointer grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-3 px-3.5 py-2.5 transition-colors sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                  {single ? (
                    <input
                      type="radio"
                      className="accent-primary row-span-2 size-4 sm:row-span-1"
                      name={name}
                      value={contact.id}
                      checked={chosen.includes(contact.id)}
                      onChange={() => choose(contact.id)}
                    />
                  ) : (
                    <Checkbox
                      className="row-span-2 sm:row-span-1"
                      name={name}
                      value={contact.id}
                      checked={chosen.includes(contact.id)}
                      onCheckedChange={(checked) =>
                        checked === true
                          ? choose(contact.id)
                          : setChosen((ids) => ids.filter((id) => id !== contact.id))
                      }
                    />
                  )}
                  <Who role={contact.role} detail={contact.name} />
                  <span className="text-muted-foreground text-sm tabular-nums">
                    {contact.phone}
                  </span>
                </label>
              </li>
            ) : canEdit && "email" in contact ? (
              <UnreachableRow
                key={contact.id}
                role={contact.role}
                detail="Nema broja"
                action="Dodaj broj"
                onAdd={() => setEdited({ contact })}
              />
            ) : null,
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

      {canEdit ? (
        <>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setEdited({ role: "" })}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novi kontakt
          </Button>

          {/* Keep a contact submission from saving the surrounding form. */}
          <div onSubmit={(event) => event.stopPropagation()}>
            <EditorDialog
              open={edited !== null}
              onClose={close}
              title={edited && "contact" in edited ? "Dodaj broj" : "Novi kontakt"}
              description="Ono što ste već upisali ostaje na stranici."
            >
              {edited ? (
                <ContactFormInPlace
                  edited={edited}
                  onCancel={close}
                  onSaved={(id) => {
                    choose(id);
                    setAddedId(id);
                    close();
                  }}
                />
              ) : null}
            </EditorDialog>
          </div>
        </>
      ) : contacts.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nema kontakata s brojem telefona. Administrator može dodati kontakt.
        </p>
      ) : null}
    </div>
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
      intent={ContactIntents.SaveFromPicker}
      phoneRequired
      startWithPhone={"contact" in edited || edited.role !== ""}
      lastResult={fetcher.data?.result ?? null}
      submitting={fetcher.state !== "idle"}
      onCancel={onCancel}
    />
  );
}
