import { useState } from "react";

import { Pin, Star } from "lucide-react";

import { EndDateField } from "#app/components/forms/end-date-field";
import { FlagGrid, FlagToggle } from "#app/features/posts/admin/components/flag-toggle";
import {
  HIGHLIGHT_KINDS,
  HIGHLIGHT_LABEL,
  type Highlight,
  type HighlightKind,
} from "#app/features/posts/post-highlight";
import { presetEndDate, savedEndDate, type EndDateChoice } from "#app/lib/end-date";

const ICON = {
  featured: <Star className="text-secondary h-4 w-4" aria-hidden="true" />,
  pinned: <Pin className="text-primary h-4 w-4" aria-hidden="true" />,
};

const DURATION_LABEL: Record<HighlightKind, string> = {
  featured: "Koliko dugo je istaknuto",
  pinned: "Koliko dugo je na vrhu",
};

export type HighlightErrors = Record<HighlightKind, string[] | undefined>;

type HighlightFieldsProps = {
  saved: Record<HighlightKind, Highlight | null>;
  errors: HighlightErrors;
};

/** The post form's "Istaknuto" and "Na vrhu" options, each with its own last day. */
export function HighlightFields({ saved, errors }: HighlightFieldsProps) {
  const [initial] = useState<Record<HighlightKind, EndDateChoice | null>>(() => ({
    featured: saved.featured && savedEndDate(saved.featured.lastDay),
    pinned: saved.pinned && savedEndDate(saved.pinned.lastDay),
  }));
  const [choices, setChoices] = useState(initial);

  const change = (kind: HighlightKind, choice: EndDateChoice | null) =>
    setChoices((current) => ({ ...current, [kind]: choice }));

  // The second highlight starts from the first one's choice, since both usually end together.
  const startingChoice = (kind: HighlightKind) =>
    initial[kind] ?? choices.featured ?? choices.pinned ?? presetEndDate("30");

  return (
    <>
      <FlagGrid>
        {HIGHLIGHT_KINDS.map((kind) => {
          const choice = choices[kind];

          return (
            <div key={kind}>
              <FlagToggle
                id={`post-${kind}`}
                name={kind}
                checked={choice !== null}
                onCheckedChange={(on) => change(kind, on ? startingChoice(kind) : null)}
                icon={ICON[kind]}
                label={HIGHLIGHT_LABEL[kind]}
              />
              {choice ? (
                <div className="pt-1 pb-3">
                  <EndDateField
                    id={`post-${kind}-until`}
                    name={`${kind}Until`}
                    label={DURATION_LABEL[kind]}
                    choice={choice}
                    onChange={(next) => change(kind, next)}
                    errors={errors[kind]}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </FlagGrid>

      {choices.featured && choices.pinned ? (
        <p role="status" className="text-primary text-sm font-medium">
          Objava će imati obje oznake. Među objavama na vrhu novije se prikazuju prve.
        </p>
      ) : null}
    </>
  );
}
