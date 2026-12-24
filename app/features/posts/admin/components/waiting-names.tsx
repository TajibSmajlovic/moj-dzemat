import { Form } from "react-router";

import { Check } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { ShowMore } from "#app/components/ui/show-more";
import { NameAnswerButton } from "#app/features/posts/admin/components/name-answer-button";
import type { AdminSignup } from "#app/features/posts/admin/signup-admin.server";
import { SignupAdminIntents } from "#app/features/posts/admin/signup-intents";
import { awaitsApproval, peopleLabel } from "#app/features/posts/signups/signup";
import { IntentInput } from "#app/lib/intent";

type WaitingNamesProps = {
  signups: AdminSignup[];
  /** When the page was read, so nobody approves a name they have not seen. */
  seenAt: number;
};

/** The rest stay closed, so the list of everyone is not pushed far down. */
const VISIBLE_NAMES = 5;

/** The full names an editor still decides about. Until then the public list shows initials. */
export function WaitingNames({ signups, seenAt }: WaitingNamesProps) {
  const waiting = signups.filter((signup) => awaitsApproval(signup));
  const rest = waiting.slice(VISIBLE_NAMES);

  if (waiting.length === 0) return null;

  return (
    <section aria-labelledby="waiting-names-heading">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <h2 id="waiting-names-heading" className="font-display text-xl font-semibold">
          Imena koja čekaju
        </h2>
        {waiting.length > 1 ? <ApproveAll waiting={waiting} seenAt={seenAt} /> : null}
      </div>
      <AdminPanel className="mt-2">
        <NameList signups={waiting.slice(0, VISIBLE_NAMES)} seenAt={seenAt} />
        {rest.length > 0 ? (
          <ShowMore label={`Prikaži još (${rest.length})`}>
            <div className="border-border border-t">
              <NameList signups={rest} seenAt={seenAt} />
            </div>
          </ShowMore>
        ) : null}
      </AdminPanel>
    </section>
  );
}

function NameList({ signups, seenAt }: WaitingNamesProps) {
  return (
    <ul className="divide-border divide-y">
      {signups.map(({ id, name, people }) => (
        <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1 basis-32 wrap-anywhere">
            <p className="font-medium">{name}</p>
            <p className="text-muted-foreground text-xs">
              {peopleLabel(people)}, zasad pišu inicijali
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <NameAnswerButton answer={{ intent: SignupAdminIntents.Approve, id, seenAt }}>
              <Check aria-hidden="true" />
              Odobri
              <span className="sr-only">: {name}</span>
            </NameAnswerButton>
            <NameAnswerButton answer={{ intent: SignupAdminIntents.Refuse, id }}>
              Odbij
              <span className="sr-only">: {name}</span>
            </NameAnswerButton>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ApproveAll({ waiting, seenAt }: { waiting: AdminSignup[]; seenAt: number }) {
  const formId = "approve-all-names";

  return (
    <Form id={formId} method="post">
      <IntentInput intent={SignupAdminIntents.ApproveAll} />
      <input type="hidden" name="seenAt" value={seenAt} />
      <ConfirmAction
        form={formId}
        tone="default"
        title="Prikazati ova puna imena?"
        description={
          <span className="block max-h-60 overflow-y-auto wrap-anywhere">
            {waiting.map(({ name }) => name).join(", ")}
          </span>
        }
        confirmLabel="Odobri sve"
      >
        <Button type="button" variant="link" className="min-h-11 px-0">
          Odobri sve
        </Button>
      </ConfirmAction>
    </Form>
  );
}
