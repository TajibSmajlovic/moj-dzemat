import type { ReactNode } from "react";
import { useSubmit } from "react-router";

import { Button } from "#app/components/ui/button";
import type { SignupAdminIntents } from "#app/features/posts/admin/signup-intents";

type NameAnswerButtonProps = {
  /** `seenAt` is when the page was read, so nobody approves a name they have not seen. */
  answer:
    | { intent: typeof SignupAdminIntents.Approve; id: string; seenAt: number }
    | { intent: typeof SignupAdminIntents.Refuse | typeof SignupAdminIntents.Unlist; id: string };
  children: ReactNode;
};

/** What an editor decides about a name on the public list. It takes effect at once. */
export function NameAnswerButton({ answer, children }: NameAnswerButtonProps) {
  const submit = useSubmit();

  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      onClick={() => void submit(answer, { method: "post" })}
    >
      {children}
    </Button>
  );
}
