import { NameAnswerButton } from "#app/features/posts/admin/components/name-answer-button";
import type { AdminSignup } from "#app/features/posts/admin/signup-admin.server";
import { SignupAdminIntents } from "#app/features/posts/admin/signup-intents";
import { awaitsApproval, shownName } from "#app/features/posts/signups/signup";

type SignupListDecisionProps = {
  signup: AdminSignup;
  /** When the page was read. */
  seenAt: number;
};

/**
   What the public list shows for someone who signed up themselves. Only they
   choose the name; the editor's answer takes effect at once, without saving the form.
 */
export function SignupListDecision({ signup, seenAt }: SignupListDecisionProps) {
  const { id } = signup;
  const shown = shownName(signup);
  const waiting = awaitsApproval(signup);

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Na javnom spisku</p>
      <p className="text-muted-foreground text-sm wrap-anywhere">
        {shown === null
          ? "Nije na spisku."
          : waiting
            ? `Zasad piše „${shown}“. Puno ime čeka odobrenje.`
            : `Piše „${shown}“.`}
      </p>
      {shown === null ? null : (
        <div className="flex flex-wrap gap-2">
          {waiting ? (
            <>
              <NameAnswerButton answer={{ intent: SignupAdminIntents.Approve, id, seenAt }}>
                Odobri puno ime
              </NameAnswerButton>
              <NameAnswerButton answer={{ intent: SignupAdminIntents.Refuse, id }}>
                Odbij
              </NameAnswerButton>
            </>
          ) : null}
          <NameAnswerButton answer={{ intent: SignupAdminIntents.Unlist, id }}>
            Skloni sa spiska
          </NameAnswerButton>
        </div>
      )}
    </div>
  );
}
