import { useState } from "react";

import { getFormProps, getInputProps, useForm, type SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import { ConfirmCheckbox } from "#app/components/forms/confirm-checkbox";
import { EditorForm } from "#app/components/forms/editor-form";
import { Field } from "#app/components/forms/field";
import { FormActions } from "#app/components/forms/form-actions";
import { useEarlyEdit } from "#app/components/forms/use-early-edit";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { Button } from "#app/components/ui/button";
import { ProjectListIntents } from "#app/features/projects/admin/project-intents";
import {
  formatAmount,
  formatKm,
  formatKmDifference,
  parseKm,
} from "#app/features/projects/project-money";
import { fundingSchema, isDecrease } from "#app/features/projects/project-schema";
import { dateToYmd, formatYmdLong, getTodayYmd } from "#app/lib/date";
import { IntentInput } from "#app/lib/intent";

type CurrentFunding = {
  id: number;
  raised: number | null;
  asOf: Date | null;
  goal: number | null;
};

type Props = {
  projectId: string;
  current: CurrentFunding | null;
  lastResult: SubmissionResult<string[]> | null;
  /** Another editor saved while this form was open; it now starts from their values. */
  stale: boolean;
  submitting: boolean;
  onCancel?: VoidFunction;
};

/** Render with `key={current?.id}`, so a new entry starts a fresh form. */
export function AmountForm({ projectId, current, lastResult, stale, submitting, onCancel }: Props) {
  const [raised, setRaised] = useState(() => amountText(current?.raised));
  // The amount as it stood when the editor left the field. Half-typed amounts are
  // almost always lower, and must not make the confirmation jump in and out.
  const [settledRaised, setSettledRaised] = useState(raised);
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const savedRaised = current?.raised ?? null;
  const [form, fields] = useForm({
    id: `amount-${projectId}`,
    lastResult,
    defaultValue: { goal: amountText(current?.goal) },
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: fundingSchema(savedRaised) });
    },
  });

  const next = amountOf(raised);
  const lowersTotal =
    isAmountText(settledRaised) && isDecrease(savedRaised, amountOf(settledRaised));
  const raisedChanged = next !== savedRaised;
  // A new total is confirmed today unless the editor says otherwise. Changing
  // only the goal must not make the old total look freshly confirmed.
  const savedDay = current?.asOf ? dateToYmd(current.asOf) : null;
  const day = chosenDay ?? (raisedChanged ? getTodayYmd() : (savedDay ?? getTodayYmd()));
  const raisedRef = useEarlyEdit<HTMLInputElement>(raised, (value) => {
    setRaised(value);
    setSettledRaised(value);
  });
  const dayRef = useEarlyEdit<HTMLInputElement>(day, setChosenDay);
  const { defaultValue: _raised, ...raisedProps } = getInputProps(fields.raised, { type: "text" });
  const { defaultValue: _asOf, ...dayProps } = getInputProps(fields.asOf, { type: "date" });

  return (
    <EditorForm method="post" {...getFormProps(form)} className="flex h-full flex-col">
      <IntentInput intent={ProjectListIntents.SaveAmount} />
      <input type="hidden" name="id" value={projectId} />
      <input type="hidden" name="basedOn" value={current?.id ?? ""} />

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {stale ? (
          <Alert variant="destructive">
            <AlertDescription>
              Drugi urednik je u međuvremenu promijenio stanje. Ispod su trenutne vrijednosti.
              Provjerite ih i unesite svoju izmjenu ponovo.
            </AlertDescription>
          </Alert>
        ) : null}

        <Field
          label="Ukupno prikupljeno (KM)"
          hint="Cijeli iznos do sada, a ne samo nova uplata. Npr. 12.500 ili 12.500,50."
          errors={fields.raised.errors}
          inputProps={{
            ...raisedProps,
            inputMode: "decimal",
            autoComplete: "off",
            ref: raisedRef,
            value: raised,
            onChange: (event) => setRaised(event.currentTarget.value),
            onBlur: () => setSettledRaised(raised),
          }}
        />

        <dl
          aria-label="Pregled izmjene"
          className="bg-muted/40 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xl border p-4 text-sm"
        >
          <dt className="text-muted-foreground">Trenutno stanje</dt>
          <dd className="text-right font-medium tabular-nums">
            {savedRaised === null ? "Nije uneseno" : formatKm(savedRaised)}
            {savedDay ? (
              <span className="text-muted-foreground block text-xs font-normal">
                na dan {formatYmdLong(savedDay)}
              </span>
            ) : null}
          </dd>
          <dt className="text-muted-foreground">Novo stanje</dt>
          <dd className="text-right font-medium tabular-nums">
            {next === null ? "—" : formatKm(next)}
          </dd>
          <dt className="text-muted-foreground">Razlika</dt>
          <dd className="text-right font-semibold tabular-nums">
            {next === null ? "—" : formatKmDifference(next - (savedRaised ?? 0))}
          </dd>
        </dl>

        {lowersTotal || fields.confirmDecrease.errors ? (
          <ConfirmCheckbox
            field={fields.confirmDecrease}
            label="Potvrđujem da je novi, manji iznos ispravan"
          />
        ) : null}

        <Field
          label="Stanje na dan"
          errors={fields.asOf.errors}
          inputProps={{
            ...dayProps,
            max: getTodayYmd(),
            ref: dayRef,
            value: day,
            onChange: (event) => setChosenDay(event.currentTarget.value),
          }}
        />

        <Field
          label="Cilj (KM, nije obavezno)"
          hint="Bez cilja se ne prikazuju traka i postotak."
          errors={fields.goal.errors}
          inputProps={{
            ...getInputProps(fields.goal, { type: "text" }),
            inputMode: "decimal",
            autoComplete: "off",
          }}
        />
      </div>

      {/* In the side sheet the button stays in view; on the page the form is short. */}
      <FormActions sticky={onCancel !== undefined}>
        {onCancel ? (
          <Button type="button" variant="ghost" className="min-h-11" onClick={onCancel}>
            Odustani
          </Button>
        ) : null}
        <Button type="submit" className="min-h-11" disabled={submitting}>
          {submitting ? "Spremanje…" : "Potvrdi stanje"}
        </Button>
      </FormActions>
    </EditorForm>
  );
}

function amountOf(text: string): number | null {
  return text.trim() === "" ? null : parseKm(text);
}

/** Empty text counts: it removes the total. */
function isAmountText(text: string): boolean {
  return text.trim() === "" || parseKm(text) !== null;
}

function amountText(amount: number | null | undefined): string {
  return amount === null || amount === undefined ? "" : formatAmount(amount);
}
