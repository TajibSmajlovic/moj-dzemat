import { useState } from "react";
import { href, Link, useNavigation } from "react-router";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { AdminPanel } from "#app/components/admin/admin-panel";
import { Button } from "#app/components/ui/button";
import { adminUserContext } from "#app/features/auth/auth-context";
import { getCommunityInfo } from "#app/features/contact/contact.server";
import { PostForm } from "#app/features/posts/admin/components/post-form";
import { PostTypePicker } from "#app/features/posts/admin/components/post-type-picker";
import {
  createOrUpdatePostFromForm,
  parsePostFormData,
} from "#app/features/posts/admin/post-admin.server";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import { POST_TEMPLATES, type BankDetails } from "#app/features/posts/admin/post-templates";
import { POST_TYPE_PARAM, adminNewPostHref } from "#app/features/posts/post-routes";
import { isPostType, type PostTypeValue } from "#app/features/posts/post-type";
import { cn } from "#app/lib/cn";
import { isSubmittingIntent } from "#app/lib/intent";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { env } from "#app/server/env.server";

import type { Route } from "./+types/admin.objave.nova";

export function meta({ loaderData }: Route.MetaArgs) {
  const heading = loaderData?.type ? POST_TEMPLATES[loaderData.type].heading : "Nova objava";

  return buildNoindexMeta(`${heading} · Admin`, ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context, request }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const requestedType = new URL(request.url).searchParams.get(POST_TYPE_PARAM);
  const type = isPostType(requestedType) ? requestedType : null;
  const webPushEnabled = env().WEB_PUSH_ENABLED;

  return {
    type,
    templateContext: {
      // Loaded for every type: the editor may switch to `sergija` inside the form.
      bankDetails: type ? await publicBankDetails() : null,
      webPushEnabled,
    },
  };
}

/** The `sergija` template shows the account only where the contact page shows it. */
async function publicBankDetails(): Promise<BankDetails | null> {
  const info = await getCommunityInfo();

  if (!info.showBank || !info.bankAccount) return null;

  return {
    account: info.bankAccount,
    beneficiary: info.bankBeneficiary,
    bankName: info.bankName,
  };
}

export async function action({ request, context }: Route.ActionArgs) {
  const user = context.get(adminUserContext);

  const formData = await parsePostFormData(request);
  const intent = formData.get("intent");

  invariantResponse(intent === PostAdminIntents.Create, "Nepodržana radnja.");

  return createOrUpdatePostFromForm({
    formData,
    authorId: user.id,
    intent: "create",
  });
}

export default function AdminNewPost({ actionData, loaderData }: Route.ComponentProps) {
  if (!loaderData.type) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <AdminPageHeader
          className="mb-6"
          backTo={href("/admin/objave")}
          backLabel="Nazad na listu"
          title="Nova objava"
          description="Odaberite vrstu. Forma počinje od njenog šablona, a sve možete promijeniti prije spremanja."
        />
        <PostTypePicker typeHref={adminNewPostHref} />
      </main>
    );
  }

  return (
    <NewPostForm
      // A different type from the picker starts a fresh form.
      key={loaderData.type}
      type={loaderData.type}
      templateContext={loaderData.templateContext}
      lastResult={actionData && "result" in actionData ? actionData.result : null}
    />
  );
}

function NewPostForm({
  type,
  templateContext,
  lastResult,
}: {
  type: PostTypeValue;
  templateContext: Route.ComponentProps["loaderData"]["templateContext"];
  lastResult: Parameters<typeof PostForm>[0]["lastResult"];
}) {
  const navigation = useNavigation();
  const submitting = isSubmittingIntent(navigation, PostAdminIntents.Create);
  const [currentType, setCurrentType] = useState(type);
  const template = POST_TEMPLATES[currentType];

  return (
    <main
      className={cn(
        "mx-auto max-w-3xl px-4 py-8",
        template.imageReading === "obituary-name" && "lg:max-w-5xl",
      )}
    >
      <AdminPageHeader
        className="mb-6"
        backTo={href("/admin/objave")}
        backLabel="Nazad na listu"
        title={template.heading}
        backAction={
          <Button variant="outline" size="sm" asChild>
            <Link to={adminNewPostHref()}>Promijeni vrstu</Link>
          </Button>
        }
        description="Polja su popunjena po šablonu ove vrste. Sve možete promijeniti prije spremanja."
      />

      <AdminPanel>
        <PostForm
          newPost={{ type, templateContext }}
          onTypeChange={setCurrentType}
          lastResult={lastResult}
          submitting={submitting}
          cancelTo={href("/admin/objave")}
          webPushEnabled={templateContext.webPushEnabled}
        />
      </AdminPanel>
    </main>
  );
}
