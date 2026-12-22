import { useNavigation } from "react-router";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { useActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { publicBankAccount } from "#app/features/contact/contact";
import { getCommunityInfo } from "#app/features/contact/contact.server";
import { AmountForm } from "#app/features/projects/admin/components/amount-form";
import { ContributionsForm } from "#app/features/projects/admin/components/contributions-form";
import { FundingHistory } from "#app/features/projects/admin/components/funding-history";
import { getAdminProjectHeader } from "#app/features/projects/admin/project-admin.server";
import {
  getContributionSettings,
  getFundingHistory,
  saveContributions,
  saveFunding,
} from "#app/features/projects/admin/project-funding.server";
import { FundingIntents } from "#app/features/projects/admin/project-intents";
import {
  configuredMethods,
  CONTRIBUTION_LABEL,
} from "#app/features/projects/project-contributions";
import { adminProjectFundingHref } from "#app/features/projects/project-routes";
import { assertUnreachable, isSubmittingIntent, parseIntent } from "#app/lib/intent";
import { invariantResponse } from "#app/lib/invariant";
import { createActionToast } from "#app/lib/toast";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.projekti.$id.prikupljanje";

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const [project, settings, history, info] = await Promise.all([
    getAdminProjectHeader(params.id),
    getContributionSettings(params.id),
    getFundingHistory(params.id),
    getCommunityInfo(),
  ]);

  invariantResponse(project, "Projekat nije pronađen.", { status: 404 });

  return {
    project,
    settings,
    history,
    communityAccount: publicBankAccount(info),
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
    case FundingIntents.SaveContributions: {
      const result = await saveContributions(params.id, formData, user.id);

      return result.kind === "saved" ? saved("Način uplate je sačuvan.") : { intent, ...result };
    }
    default: {
      assertUnreachable(intent);
    }
  }
}

export default function AdminProjectFunding({ actionData, loaderData }: Route.ComponentProps) {
  const { project, settings, history, communityAccount } = loaderData;
  const navigation = useNavigation();
  const { methods, incomplete } = configuredMethods(settings, communityAccount);
  const [current] = history;
  const failed = actionData && "intent" in actionData ? actionData : null;
  const resultFor = (intent: string) =>
    failed?.intent === intent && failed.kind === "invalid" ? failed.result : null;

  useActionToast(actionData);

  return (
    <div className="space-y-8">
      {project.fundraising === "active" && methods.length === 0 ? (
        <p
          role="status"
          className="border-secondary/50 bg-secondary/10 rounded-xl border p-4 text-sm"
        >
          Prikupljanje je aktivno, ali posjetioci ne vide nijedan način uplate. Uključite barem
          jedan ispod.
        </p>
      ) : null}
      {incomplete.length > 0 ? (
        <p
          role="status"
          className="border-secondary/50 bg-secondary/10 rounded-xl border p-4 text-sm"
        >
          Posjetioci ne vide: {incomplete.map((kind) => CONTRIBUTION_LABEL[kind]).join(", ")}. Na
          Kontaktu nedostaju podaci javnog računa.
        </p>
      ) : null}

      <section aria-labelledby="amount-heading">
        <h2 id="amount-heading" className="font-display mb-3 text-xl font-semibold">
          Iznos i cilj
        </h2>
        <AdminPanel>
          <AmountForm
            key={current?.id}
            projectId={project.id}
            current={current ?? null}
            lastResult={resultFor(FundingIntents.SaveAmount)}
            stale={failed?.kind === "stale"}
            submitting={isSubmittingIntent(navigation, FundingIntents.SaveAmount)}
          />
        </AdminPanel>
      </section>

      <section aria-labelledby="contributions-form-heading">
        <h2 id="contributions-form-heading" className="font-display mb-3 text-xl font-semibold">
          Način uplate
        </h2>
        <ContributionsForm
          key={JSON.stringify([project.fundraising, settings])}
          fundraising={project.fundraising}
          settings={settings}
          communityAccount={communityAccount}
          lastResult={resultFor(FundingIntents.SaveContributions)}
          submitting={isSubmittingIntent(navigation, FundingIntents.SaveContributions)}
        />
      </section>

      <section aria-labelledby="history-heading">
        <h2 id="history-heading" className="font-display text-xl font-semibold">
          Historija
        </h2>
        <p className="text-muted-foreground mt-1 mb-4 text-sm">Vidljiva je samo u adminu.</p>
        <FundingHistory entries={history} />
      </section>
    </div>
  );
}
