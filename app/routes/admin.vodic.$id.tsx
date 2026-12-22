import { useState } from "react";
import { data, Form, href, Link, useNavigation } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";
import { ExternalLink, EyeOff, ScanEye, Trash2 } from "lucide-react";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { AdminPanel } from "#app/components/admin/admin-panel";
import { VisibilityNote } from "#app/components/admin/visibility-note";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { adminUserContext } from "#app/features/auth/auth-context";
import { ContactPicker } from "#app/features/contact/admin/components/contact-picker";
import { getAdminContacts } from "#app/features/contact/admin/contact-admin.server";
import { GuideForm } from "#app/features/guides/admin/components/guide-form";
import { deleteGuide, hideGuide, updateGuide } from "#app/features/guides/admin/guide-admin.server";
import { GuideIntents } from "#app/features/guides/admin/guide-intents";
import {
  adminGuideHref,
  adminGuidePreviewHref,
  guideHref,
} from "#app/features/guides/guide-routes";
import { guideSchema } from "#app/features/guides/guide-schema";
import { getAdminGuide } from "#app/features/guides/guides.server";
import { assertUnreachable, IntentInput, parseIntent } from "#app/lib/intent";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { createActionToast } from "#app/lib/toast";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.vodic.$id";

export function meta() {
  return buildNoindexMeta("Uredi uputu · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);
  const [guide, contacts] = await Promise.all([getAdminGuide(params.id), getAdminContacts()]);

  invariantResponse(guide, "Uputa nije pronađena.", { status: 404 });

  return { guide, contacts };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, GuideIntents);

  switch (intent) {
    case GuideIntents.Save: {
      const saved = await getAdminGuide(params.id);

      invariantResponse(saved, "Uputa nije pronađena.", { status: 404 });

      const publish = saved.visibility !== "published" && formData.get("publish") === "on";
      const submission = parseWithZod(formData, {
        schema: guideSchema({ complete: publish || saved.visibility === "published" }),
      });

      if (submission.status !== "success") {
        return data({ result: submission.reply() }, { status: 400 });
      }

      await updateGuide(params.id, { values: submission.value, publish, userId: user.id });

      return redirectWithToast(
        adminGuideHref(params.id),
        createActionToast({
          action: "update",
          description: publish ? "Uputa je objavljena." : "Izmjene su sačuvane.",
        }),
      );
    }
    case GuideIntents.Hide: {
      await hideGuide(params.id, user.id);

      return redirectWithToast(
        adminGuideHref(params.id),
        createActionToast({ action: "update", description: "Posjetioci više ne vide uputu." }),
      );
    }
    case GuideIntents.Delete: {
      await deleteGuide(params.id, user.id);

      return redirectWithToast(
        href("/admin/vodic"),
        createActionToast({ action: "delete", description: "Uputa je obrisana." }),
      );
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

const DELETE_FORM_ID = "delete-guide";

export default function AdminGuide({ actionData, loaderData }: Route.ComponentProps) {
  const { guide, contacts } = loaderData;
  const isPublished = guide.visibility === "published";
  const navigation = useNavigation();
  const chosen = contacts
    .filter(({ id }) => guide.contacts.some((contact) => contact.id === id))
    .map(({ id }) => id);
  const [savedChoice, setSavedChoice] = useState(chosen);
  const stillListed = savedChoice.filter((id) => contacts.some((contact) => contact.id === id));

  // The contact page can move or delete a contact, which is not a new choice.
  if (stillListed.length !== chosen.length || stillListed.some((id) => !chosen.includes(id))) {
    setSavedChoice(chosen);
  }

  return (
    <main className="mx-auto max-w-4xl px-3 py-6 sm:px-4 sm:py-8">
      <AdminPageHeader
        className="mb-6"
        backTo={href("/admin/vodic")}
        backLabel="Nazad na vodič"
        title={guide.title}
        description={<VisibilityNote visibility={guide.visibility} />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="min-h-11">
              {isPublished ? (
                <Link to={guideHref(guide.slug)}>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Javna stranica
                </Link>
              ) : (
                <Link to={adminGuidePreviewHref(guide.id)}>
                  <ScanEye className="h-4 w-4" aria-hidden="true" />
                  Pregledaj
                </Link>
              )}
            </Button>
            {isPublished ? (
              <Form method="post">
                <IntentInput intent={GuideIntents.Hide} />
                <Button type="submit" variant="outline" className="min-h-11">
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                  Sakrij
                </Button>
              </Form>
            ) : null}
          </div>
        }
      />
      <AdminPanel>
        <GuideForm
          // A save starts a fresh form. Hiding the guide or changing its contacts on the contact
          // page must not take away text that is not saved yet.
          key={JSON.stringify({ ...guide, visibility: null, contacts: savedChoice })}
          guide={guide}
          contactPicker={<ContactPicker name="contacts" contacts={contacts} chosen={chosen} />}
          lastResult={actionData?.result ?? null}
          submitting={navigation.state === "submitting"}
          cancelTo={href("/admin/vodic")}
        />
      </AdminPanel>
      <Form id={DELETE_FORM_ID} method="post" className="mt-4">
        <IntentInput intent={GuideIntents.Delete} />
        <ConfirmAction
          form={DELETE_FORM_ID}
          title="Obrisati uputu?"
          description={
            <>
              Uputa <strong className="text-foreground">"{guide.title}"</strong> bit će trajno
              uklonjena, a kontakti ostaju. Ako je želite samo skloniti s javne stranice, sakrijte
              je.
            </>
          }
          confirmLabel="Obriši uputu"
        >
          <Button type="button" variant="remove" className="min-h-11">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Obriši uputu
          </Button>
        </ConfirmAction>
      </Form>
    </main>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <SegmentErrorBoundary
      error={error}
      tone="admin"
      backTo={href("/admin/vodic")}
      backLabel="Nazad na vodič"
    />
  );
}
