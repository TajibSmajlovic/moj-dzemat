import { data, href, Link, useNavigation } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { AdminPanel } from "#app/components/admin/admin-panel";
import { Button } from "#app/components/ui/button";
import { adminUserContext } from "#app/features/auth/auth-context";
import { ContactPicker } from "#app/features/contact/admin/components/contact-picker";
import { getPickerContacts } from "#app/features/contact/admin/contact-admin.server";
import { GuideForm } from "#app/features/guides/admin/components/guide-form";
import { GuideTopicPicker } from "#app/features/guides/admin/components/guide-topic-picker";
import { createGuide } from "#app/features/guides/admin/guide-admin.server";
import { GUIDE_TOPICS, isGuideTopic } from "#app/features/guides/admin/guide-topics";
import { adminGuideHref, guideTopicParam, OTHER_TOPIC } from "#app/features/guides/guide-routes";
import { guideSchema } from "#app/features/guides/guide-schema";
import { getAdminGuides } from "#app/features/guides/guides.server";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { createActionToast } from "#app/lib/toast";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.vodic.novi";

export function meta() {
  return buildNoindexMeta("Nova uputa · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context, url }: Route.LoaderArgs) {
  const canEditContacts = context.get(adminUserContext).administrator;
  const topic = guideTopicParam(url);
  const [guides, contacts] = await Promise.all([
    getAdminGuides(),
    getPickerContacts(canEditContacts),
  ]);

  return {
    topic: topic === OTHER_TOPIC || isGuideTopic(topic) ? topic : null,
    guides,
    contacts,
    canEditContacts,
  };
}

export async function action({ request, context, url }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const publish = formData.get("publish") === "on";
  const submission = parseWithZod(formData, { schema: guideSchema({ complete: publish }) });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  const topic = guideTopicParam(url);
  const guide = await createGuide({
    values: submission.value,
    topic: isGuideTopic(topic) ? topic : null,
    publish,
    userId: user.id,
  });

  return redirectWithToast(
    adminGuideHref(guide.id),
    createActionToast({
      action: "create",
      description: publish ? "Uputa je objavljena." : "Nacrt je sačuvan.",
    }),
  );
}

export default function AdminNewGuide({ actionData, loaderData }: Route.ComponentProps) {
  const { topic, guides, contacts } = loaderData;
  const navigation = useNavigation();

  if (topic === null) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <AdminPageHeader
          className="mb-6"
          backTo={href("/admin/vodic")}
          backLabel="Nazad na vodič"
          title="Nova uputa"
          description="Odaberite temu. Forma počinje od pripremljenog teksta, a sve možete promijeniti."
        />
        <GuideTopicPicker guides={guides} />
      </main>
    );
  }

  const prepared = isGuideTopic(topic) ? GUIDE_TOPICS[topic] : null;

  return (
    <main className="mx-auto max-w-4xl px-3 py-6 sm:px-4 sm:py-8">
      <AdminPageHeader
        className="mb-6"
        backTo={href("/admin/vodic")}
        backLabel="Nazad na vodič"
        backAction={
          <Button variant="outline" size="sm" asChild>
            <Link to={href("/admin/vodic/novi")}>Promijeni temu</Link>
          </Button>
        }
        title="Nova uputa"
        description={
          prepared
            ? "Tekst je pripremljen. Mjesta koja treba popuniti označena su sa [Dopuniti: …]."
            : "Napišite kratko i redom šta čovjek treba uraditi."
        }
      />
      <AdminPanel>
        <GuideForm
          canEditContacts={loaderData.canEditContacts}
          key={topic}
          template={prepared?.text}
          contactPicker={
            <ContactPicker
              canEdit={loaderData.canEditContacts}
              name="contacts"
              contacts={contacts}
              suggestedRoles={prepared?.roles}
            />
          }
          lastResult={actionData?.result ?? null}
          submitting={navigation.state === "submitting"}
          cancelTo={href("/admin/vodic")}
        />
      </AdminPanel>
    </main>
  );
}
