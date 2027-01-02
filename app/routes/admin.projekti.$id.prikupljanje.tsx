import { useNavigate, useNavigation, useSearchParams } from "react-router";

import { EditorDialog } from "#app/components/admin/editor-dialog";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { useActionToast, withActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { ContactPicker } from "#app/features/contact/admin/components/contact-picker";
import { getPickerContacts } from "#app/features/contact/admin/contact-admin.server";
import { useSavedChoice } from "#app/features/contact/admin/use-saved-choice";
import { publicBankAccount } from "#app/features/contact/contact";
import { getCommunityInfo } from "#app/features/contact/contact.server";
import { AmountForm } from "#app/features/projects/admin/components/amount-form";
import { ContributionsForm } from "#app/features/projects/admin/components/contributions-form";
import { FundingOverview } from "#app/features/projects/admin/components/funding-overview";
import {
  FundraisingOff,
  FundraisingStatus,
} from "#app/features/projects/admin/components/fundraising-status";
import { getAdminProjectHeader } from "#app/features/projects/admin/project-admin.server";
import {
  getContributionSettings,
  getFundingHistory,
  saveContributions,
  saveFunding,
  setFundraising,
} from "#app/features/projects/admin/project-funding.server";
import { FundingIntents } from "#app/features/projects/admin/project-intents";
import {
  configuredMethods,
  CONTRIBUTION_LABEL,
  type ContributionKind,
} from "#app/features/projects/project-contributions";
import { adminProjectFundingHref, AMOUNT_PARAM } from "#app/features/projects/project-routes";
import { FundraisingSchema } from "#app/features/projects/project-schema";
import { assertUnreachable, isSubmittingIntent, parseIntent } from "#app/lib/intent";
import { invariantResponse } from "#app/lib/invariant";
import { createActionToast, toastResult } from "#app/lib/toast";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.projekti.$id.prikupljanje";

export async function loader({ context, params }: Route.LoaderArgs) {
  const { administrator } = context.get(adminUserContext);

  const [project, settings, history, info, contacts] = await Promise.all([
    getAdminProjectHeader(params.id),
    getContributionSettings(params.id),
    getFundingHistory(params.id, administrator),
    getCommunityInfo(),
    getPickerContacts(administrator),
  ]);

  invariantResponse(project, "Projekat nije pronađen.", { status: 404 });

  return {
    fundraising: project.fundraising,
    settings,
    history,
    communityAccount: publicBankAccount(info),
    contacts,
    canEditContacts: administrator,
  };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await request.formData();
  const intent = parseIntent(formData, FundingIntents);
  const saved = (description: string) =>
    redirectWithToast(
      adminProjectFundingHref(params.id),
      createActionToast({ action: "update", description }),
    );

  switch (intent) {
    case FundingIntents.SaveAmount: {
      const result = await saveFunding(params.id, formData, user.id);

      return result.kind === "saved" ? saved("Stanje je potvrđeno.") : { intent, ...result };
    }
    case FundingIntents.SetFundraising: {
      const status = FundraisingSchema.safeParse(formData.get("fundraising"));

      invariantResponse(status.success, "Nepoznat status prikupljanja.", { status: 400 });
      await setFundraising(params.id, status.data, user.id);

      return toastResult({ action: "update", description: "Status prikupljanja je sačuvan." });
    }
    case FundingIntents.SaveContributions: {
      const result = await saveContributions(params.id, formData, user.id);

      return result.kind === "saved" ? saved("Način uplate je sačuvan.") : { intent, ...result };
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  return withActionToast(serverAction());
}

export default function AdminProjectFunding({
  actionData,
  loaderData,
  params,
}: Route.ComponentProps) {
  const { fundraising, settings, history, communityAccount, contacts } = loaderData;
  const navigation = useNavigation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { methods, incomplete } = configuredMethods(settings, communityAccount);
  const [current] = history;
  const chosen = settings?.personalContactId ? [settings.personalContactId] : [];
  const savedChoice = useSavedChoice(contacts, chosen);
  const pageHref = adminProjectFundingHref(params.id);
  const closeDialog = () => void navigate(pageHref, { preventScrollReset: true });
  const failed = actionData && "intent" in actionData ? actionData : null;
  const resultFor = (intent: string) =>
    failed?.intent === intent && failed.kind === "invalid" ? failed.result : null;

  useActionToast(actionData);

  if (fundraising === "none") {
    return <FundraisingOff hasEarlierData={settings !== null || history.length > 0} />;
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="amount-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="amount-heading" className="font-display text-xl font-semibold">
            Iznos i cilj
          </h2>
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            Prikupljanje
            <FundraisingStatus fundraising={fundraising} />
          </div>
        </div>
        <FundingOverview history={history} newAmountHref={`${pageHref}?${AMOUNT_PARAM}=1`} />
      </section>

      <section aria-labelledby="contributions-form-heading" className="space-y-4">
        <h2 id="contributions-form-heading" className="font-display text-xl font-semibold">
          Račun i načini uplate
        </h2>
        <MissingMethods
          noneShown={methods.length === 0 && fundraising === "active"}
          incomplete={incomplete}
        />
        <ContributionsForm
          canEditContacts={loaderData.canEditContacts}
          // A save starts a fresh form.
          key={JSON.stringify({
            ...settings,
            personalContact: null,
            personalContactId: savedChoice,
          })}
          settings={settings}
          communityAccount={communityAccount}
          contacts={contacts}
          contactPicker={
            <ContactPicker
              canEdit={loaderData.canEditContacts}
              name="personalContactId"
              single
              contacts={contacts}
              chosen={chosen}
            />
          }
          lastResult={resultFor(FundingIntents.SaveContributions)}
          submitting={isSubmittingIntent(navigation, FundingIntents.SaveContributions)}
        />
      </section>

      <EditorDialog open={searchParams.has(AMOUNT_PARAM)} onClose={closeDialog} title="Novi iznos">
        <AmountForm
          key={current?.id}
          projectId={params.id}
          current={current ?? null}
          lastResult={resultFor(FundingIntents.SaveAmount)}
          stale={failed?.kind === "stale"}
          submitting={isSubmittingIntent(navigation, FundingIntents.SaveAmount)}
          onCancel={closeDialog}
        />
      </EditorDialog>
    </div>
  );
}

/** What visitors miss although the editor may think it is there. */
function MissingMethods({
  noneShown,
  incomplete,
}: {
  noneShown: boolean;
  incomplete: ContributionKind[];
}) {
  const withoutAccount = incomplete.filter((kind) => kind !== "personal");
  const problems = [
    noneShown
      ? "Prikupljanje je aktivno, ali posjetioci ne vide nijedan način uplate. Uključite barem jedan ispod."
      : null,
    withoutAccount.length > 0
      ? `Posjetioci ne vide: ${withoutAccount.map((kind) => CONTRIBUTION_LABEL[kind]).join(", ")}. Na Kontaktu nedostaju podaci javnog računa.`
      : null,
    incomplete.includes("personal")
      ? "Posjetioci ne vide: Lična donacija. Osoba koja ju je primala obrisana je s Kontakta, pa odaberite drugu."
      : null,
  ].filter((problem) => problem !== null);

  return problems.map((problem) => (
    <Alert key={problem} variant="warning" role="status">
      <AlertDescription>{problem}</AlertDescription>
    </Alert>
  ));
}
