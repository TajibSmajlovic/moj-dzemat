import type { FieldMetadata } from "@conform-to/react";

import { useOwnField } from "#app/components/forms/use-own-field";
import { LISTED_AS, shownName, withCompany } from "#app/features/posts/signups/signup";
import type { SignupInput } from "#app/features/posts/signups/signup-schema";

const LISTED_AS_LABEL = {
  initials: "Samo inicijali",
  full: "Puno ime",
} as const satisfies Record<(typeof LISTED_AS)[number], string>;

const EXAMPLE_NAME = "Ahmed Hodžić";

export type SignupFields = {
  [Name in keyof SignupInput]-?: FieldMetadata<SignupInput[Name], SignupInput>;
};

/** How the public list names this person, with a preview of what everyone will see. */
export function ListedAsField({ fields }: { fields: SignupFields }) {
  const listedAs = useOwnField(fields.listedAs);
  const typedName = useOwnField(fields.name).value?.trim() ?? "";
  const people = Number(useOwnField(fields.people).value) || 1;
  const chosen = listedAs.initialValue ?? "initials";

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Kako da piše ime?</legend>
      <div className="divide-border/60 divide-y">
        {LISTED_AS.map((option) => {
          const id = `${listedAs.id}-${option}`;
          const shown = shownName({
            name: typedName === "" ? EXAMPLE_NAME : typedName,
            nameDisplay: option,
            nameApproved: true,
          });

          return (
            <label
              key={option}
              htmlFor={id}
              className="has-focus-visible:ring-ring flex min-h-12 cursor-pointer items-center gap-3 py-2.5 text-sm has-focus-visible:rounded-sm has-focus-visible:ring-2"
            >
              <input
                id={id}
                type="radio"
                name={listedAs.name}
                value={option}
                defaultChecked={chosen === option}
                className="accent-primary size-5 shrink-0 focus:outline-none"
              />
              <span className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-3">
                <span className="font-medium">{LISTED_AS_LABEL[option]}</span>
                {shown ? (
                  <span className="text-muted-foreground max-w-full truncate">
                    {typedName === "" ? "npr. " : null}
                    {withCompany(shown, people)}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
