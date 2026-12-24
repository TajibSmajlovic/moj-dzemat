import { Check } from "lucide-react";

import { AdminRow } from "#app/components/admin/admin-row";
import { Badge } from "#app/components/ui/badge";
import type { AdminSignup } from "#app/features/posts/admin/signup-admin.server";
import { peopleLabel, shownName } from "#app/features/posts/signups/signup";

/** One sign-up in the list. It opens the form, which holds everything an editor can do with it. */
export function SignupRow({
  signup,
  editHref,
  namesPublic,
}: {
  signup: AdminSignup;
  editHref: string;
  namesPublic: boolean;
}) {
  return (
    <AdminRow
      to={editHref}
      title={signup.name}
      status={
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 empty:hidden sm:justify-end">
          {signup.possibleDuplicate ? (
            <Badge className="bg-secondary/15 text-foreground whitespace-normal">
              Možda dvaput
            </Badge>
          ) : null}
          {namesPublic ? <ListStatus signup={signup} /> : null}
        </div>
      }
      figure={peopleLabel(signup.people)}
    />
  );
}

/** What the public list shows for this person. */
function ListStatus({ signup }: { signup: AdminSignup }) {
  const shown = shownName(signup);

  return (
    <p className="text-muted-foreground flex min-w-0 items-center gap-1 text-xs wrap-anywhere">
      {shown === null ? (
        "Nije na spisku"
      ) : (
        <>
          <Check className="text-primary size-4 shrink-0" aria-hidden="true" />
          Na spisku: {shown}
        </>
      )}
    </p>
  );
}
