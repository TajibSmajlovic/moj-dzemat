import { data, href, useNavigate, useNavigation, useSearchParams } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { EditorDialog } from "#app/components/admin/editor-dialog";
import { withActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import {
  ContactForm,
  DeleteContactButton,
} from "#app/features/contact/admin/components/contact-form";
import { ContactSectionForm } from "#app/features/contact/admin/components/contact-section-forms";
import { ContactSectionsList } from "#app/features/contact/admin/components/contact-sections-list";
import { ContactsList } from "#app/features/contact/admin/components/contacts-list";
import {
  deleteContact,
  getAdminContacts,
  reorderContacts,
  saveContact,
  type AdminContact as AdminContactRow,
} from "#app/features/contact/admin/contact-admin.server";
import {
  CONTACT_SECTION_TITLE,
  ContactIntents,
  ContactSections,
} from "#app/features/contact/admin/contact-intents";
import { contactSectionSchema } from "#app/features/contact/contact-schema";
import { getCommunityInfo, saveContactSection } from "#app/features/contact/contact.server";
import { requireId } from "#app/lib/id";
import { assertUnreachable, isSubmittingIntent, parseIntent } from "#app/lib/intent";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { createActionToast } from "#app/lib/toast";
import { logger } from "#app/server/logger.server";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.kontakt";

export function meta() {
  return buildNoindexMeta("Kontakt · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context }: Route.LoaderArgs) {
  context.get(adminUserContext);
  const [info, contacts] = await Promise.all([getCommunityInfo(), getAdminContacts()]);

  return { info, contacts };
}

export async function action({ request, context }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, ContactIntents);

  switch (intent) {
    case ContactIntents.SaveSection: {
      const section = parseIntent(formData, ContactSections, "section");
      const { bankAccount } = await getCommunityInfo();
      const submission = parseWithZod(formData, {
        schema: contactSectionSchema(section, bankAccount),
      });

      if (submission.status !== "success") {
        return data({ result: submission.reply() }, { status: 400 });
      }

      await saveContactSection(submission.value);
      logger.info({ userId: user.id, section }, "contact page section saved");

      return redirectWithToast(
        href("/admin/kontakt"),
        createActionToast({ action: "update", description: "Izmjene su sačuvane." }),
      );
    }
    case ContactIntents.SaveContact: {
      const saved = await saveContact(formData, { chosen: false, userId: user.id });

      if (saved.kind === "invalid") return saved.response;

      return redirectWithToast(
        href("/admin/kontakt"),
        createActionToast({ action: "update", description: "Kontakt je sačuvan." }),
      );
    }
    case ContactIntents.SaveFromPicker: {
      const saved = await saveContact(formData, { chosen: true, userId: user.id });

      if (saved.kind === "invalid") return saved.response;

      // The picker shows the contact as chosen. A message would cover the save button on a phone.
      return { contactId: saved.id };
    }
    case ContactIntents.DeleteContact: {
      await deleteContact(requireId(formData.get("id")), user.id);

      return redirectWithToast(
        href("/admin/kontakt"),
        createActionToast({ action: "delete", description: "Kontakt je obrisan." }),
      );
    }
    case ContactIntents.Reorder: {
      await reorderContacts(requireId(formData.get("order")).split(","));

      return { ok: true };
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  return withActionToast(serverAction());
}

const EDIT_PARAM = "uredi";
const NEW = "novi";

const editHref = (edited: string) =>
  `${href("/admin/kontakt")}?${new URLSearchParams({ [EDIT_PARAM]: edited }).toString()}`;

export default function AdminContact({ actionData, loaderData }: Route.ComponentProps) {
  const { info, contacts } = loaderData;
  const navigation = useNavigation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const edited = searchParams.get(EDIT_PARAM);
  const section = Object.values(ContactSections).find((name) => name === edited);
  const contact = contacts.find(({ id }) => id === edited);
  const elsewhere = contact && alsoShown(contact);
  const closeDialog = () => void navigate(href("/admin/kontakt"), { preventScrollReset: true });
  const form = {
    lastResult: actionData && "result" in actionData ? actionData.result : null,
    submitting:
      isSubmittingIntent(navigation, ContactIntents.SaveSection) ||
      isSubmittingIntent(navigation, ContactIntents.SaveContact),
    onCancel: closeDialog,
  };

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-3 py-6 sm:px-4 sm:py-8">
      <AdminPageHeader
        title="Kontakt"
        description="Podaci o džematu na jednom mjestu. Koriste ih stranica Kontakt, upute i projekti."
      />

      <ContactsList contacts={contacts} newHref={editHref(NEW)} editHref={editHref} />
      <ContactSectionsList info={info} editHref={editHref} />

      <EditorDialog
        open={section !== undefined || contact !== undefined || edited === NEW}
        onClose={closeDialog}
        title={
          section ? CONTACT_SECTION_TITLE[section] : contact ? "Uredi kontakt" : "Novi kontakt"
        }
        description={elsewhere}
      >
        {section ? (
          <ContactSectionForm {...form} section={section} info={info} />
        ) : (
          <ContactForm
            {...form}
            contact={contact}
            initial={{ role: "", onContactPage: "on" }}
            intent={ContactIntents.SaveContact}
            phoneRequired={elsewhere !== undefined}
            removal={contact ? <DeleteContactButton contact={contact} /> : null}
          />
        )}
      </EditorDialog>
    </main>
  );
}

/** Where else a change of the contact shows. */
function alsoShown({ guides, donations }: AdminContactRow): string | undefined {
  const places = [
    guides.length > 0 ? `u uputama: ${guides.map(({ title }) => title).join(", ")}` : null,
    donations.length > 0
      ? `na projektima: ${donations.map(({ project }) => project.name).join(", ")}`
      : null,
  ].filter((place) => place !== null);

  return places.length > 0 ? `Izmjene vrijede i ${places.join("; ")}.` : undefined;
}
