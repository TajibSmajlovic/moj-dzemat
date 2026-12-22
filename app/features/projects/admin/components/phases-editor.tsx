import { startTransition, useActionState, useOptimistic, useState, type ReactNode } from "react";
import { Link, useFetcher, useSubmit } from "react-router";

import {
  getFormProps,
  getInputProps,
  getSelectProps,
  getTextareaProps,
  useForm,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ListChecks,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { IconActionButton } from "#app/components/admin/icon-action-button";
import { EmptyState } from "#app/components/empty-state";
import { EditorForm } from "#app/components/forms/editor-form";
import { Field } from "#app/components/forms/field";
import { FormActions } from "#app/components/forms/form-actions";
import { SelectField } from "#app/components/forms/select-field";
import { TextareaField } from "#app/components/forms/textarea-field";
import { useEarlyEdit } from "#app/components/forms/use-early-edit";
import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { PhaseIntents } from "#app/features/projects/admin/project-intents";
import type { ProjectPhaseRow } from "#app/features/projects/admin/project-phases.server";
import { PhaseMarker } from "#app/features/projects/components/phase-marker";
import { PhaseText } from "#app/features/projects/components/phase-text";
import {
  PHASE_DESCRIPTION_MAX,
  PHASE_NAME_MAX,
  ProjectPhaseSchema,
} from "#app/features/projects/project-schema";
import { PHASE_STATUSES, PHASE_STATUS_LABEL } from "#app/features/projects/project-status";
import { dateToYmd, formatYmdLong, getTodayYmd } from "#app/lib/date";
import { IntentInput } from "#app/lib/intent";

type PhasesEditorProps = {
  phases: ProjectPhaseRow[];
  newHref: string;
  editHref: (phaseId: string) => string;
};

export function PhasesEditor({ phases, newHref, editHref }: PhasesEditorProps) {
  const [reordering, setReordering] = useState(false);
  const { ids, exchange } = usePhaseOrder(phases.map(({ id }) => id));
  const shown = ids.flatMap((id) => phases.find((phase) => phase.id === id) ?? []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground max-w-md text-sm">
          Posjetioci vide faze ovim redom. Više njih može biti u toku istovremeno.
        </p>
        <div className="flex flex-wrap gap-2">
          {phases.length > 1 ? (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              aria-pressed={reordering}
              onClick={() => setReordering(!reordering)}
            >
              {reordering ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
              )}
              {reordering ? "Gotovo" : "Promijeni redoslijed"}
            </Button>
          ) : null}
          <Button asChild className="min-h-11">
            <Link to={newHref} preventScrollReset>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nova faza
            </Link>
          </Button>
        </div>
      </div>

      {phases.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          heading="Još nema faza"
          description="Faze pokazuju dokle su radovi stigli, npr. Projekat i dozvole, Temelji, Krov."
        />
      ) : (
        <AdminPanel>
          <ol className="divide-border divide-y" aria-label="Faze projekta">
            {shown.map((phase, index) => (
              <PhaseRow key={phase.id} phase={phase} position={index + 1}>
                {reordering ? (
                  <>
                    <MoveButton
                      name={phase.name}
                      direction="up"
                      onMove={index > 0 ? () => exchange(index - 1) : null}
                    />
                    <MoveButton
                      name={phase.name}
                      direction="down"
                      onMove={index < shown.length - 1 ? () => exchange(index) : null}
                    />
                  </>
                ) : (
                  <>
                    <NextStepButton phase={phase} />
                    <IconActionButton
                      label={`Uredi "${phase.name}"`}
                      tone="primary"
                      className="size-11"
                      asChild
                    >
                      <Link to={editHref(phase.id)} preventScrollReset>
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </IconActionButton>
                  </>
                )}
              </PhaseRow>
            ))}
          </ol>
        </AdminPanel>
      )}
    </div>
  );
}

/**
   A move shows at once, and the next one starts from it. Saves wait for each
   other, because one that arrived late would bring an older order back.
 */
function usePhaseOrder(savedIds: string[]) {
  const { submit } = useFetcher();
  const [ids, show] = useOptimistic(savedIds);
  const [, save] = useActionState(async (_: null, order: string[]) => {
    await submit({ intent: PhaseIntents.Reorder, order: order.join(",") }, { method: "post" });

    return null;
  }, null);

  return {
    ids,
    exchange: (index: number) =>
      startTransition(() => {
        const order = swapped(ids, index);

        show(order);
        save(order);
      }),
  };
}

/** The ids with the ones at `index` and `index + 1` exchanged. */
function swapped(ids: string[], index: number): string[] {
  const [first, second] = ids.slice(index, index + 2);

  return first && second ? [...ids.slice(0, index), second, first, ...ids.slice(index + 2)] : ids;
}

function PhaseRow({
  phase,
  position,
  children,
}: {
  phase: ProjectPhaseRow;
  position: number;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
      <PhaseMarker status={phase.status} position={position} />
      <div className="min-w-0 flex-1 basis-48">
        <h2 className="font-sans font-medium wrap-anywhere">{phase.name}</h2>
        <PhaseText phase={phase} />
        {phase.description ? (
          <p className="text-muted-foreground mt-1 text-sm wrap-anywhere whitespace-pre-line">
            {phase.description}
          </p>
        ) : null}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1">{children}</div>
    </li>
  );
}

/** The step editors take most often, without opening the form. */
function NextStepButton({ phase }: { phase: ProjectPhaseRow }) {
  const fetcher = useFetcher();

  if (phase.status === "completed") return null;

  const pending = fetcher.state !== "idle";
  const take = (intent: string) =>
    void fetcher.submit({ intent, id: phase.id }, { method: "post" });

  if (phase.status === "planned") {
    return (
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={pending}
        aria-label={`Započni fazu "${phase.name}"`}
        onClick={() => take(PhaseIntents.Start)}
      >
        <Play className="h-4 w-4" aria-hidden="true" />
        Započni
      </Button>
    );
  }

  return (
    <ConfirmAction
      tone="default"
      title={`Završiti fazu "${phase.name}"?`}
      description={`Posjetioci će vidjeti da je završena danas, ${formatYmdLong(getTodayYmd())}${
        phase.endsOn ? " Taj dan zamjenjuje planirani završetak." : ""
      } Ako je završena ranije, dan promijenite kroz uređivanje.`}
      confirmLabel="Završi fazu"
      onConfirm={() => take(PhaseIntents.Finish)}
    >
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={pending}
        aria-label={`Završi fazu "${phase.name}"`}
      >
        <Check className="h-4 w-4" aria-hidden="true" />
        Završi
      </Button>
    </ConfirmAction>
  );
}

/** Stays focusable at either end, or the keyboard would lose its place on the page. */
function MoveButton({
  name,
  direction,
  onMove,
}: {
  name: string;
  direction: "up" | "down";
  /** Missing when there is nowhere to go. */
  onMove: VoidFunction | null;
}) {
  const Icon = direction === "up" ? ArrowUp : ArrowDown;

  return (
    <IconActionButton
      label={direction === "up" ? `Pomjeri "${name}" gore` : `Pomjeri "${name}" dole`}
      aria-disabled={onMove === null}
      className="size-11 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      onClick={() => onMove?.()}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </IconActionButton>
  );
}

type PhaseFormProps = {
  phase: ProjectPhaseRow | null;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  onCancel: VoidFunction;
};

export function PhaseForm({ phase, lastResult, submitting, onCancel }: PhaseFormProps) {
  const [endsOn, setEndsOn] = useState(() => (phase?.endsOn ? dateToYmd(phase.endsOn) : ""));
  const endsOnRef = useEarlyEdit<HTMLInputElement>(endsOn, setEndsOn);
  const [form, fields] = useForm({
    id: phase ? `phase-${phase.id}` : "phase-new",
    lastResult,
    defaultValue: phase ?? { status: "planned" },
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: ProjectPhaseSchema });
    },
  });
  const completed = fields.status.value === "completed";
  const { defaultValue: _uncontrolled, ...dateProps } = getInputProps(fields.endsOn, {
    type: "date",
  });

  return (
    <EditorForm method="post" {...getFormProps(form)} className="flex h-full flex-col">
      <IntentInput intent={PhaseIntents.Save} />
      {phase ? <input type="hidden" name="id" value={phase.id} /> : null}

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <Field
          label="Naziv faze"
          errors={fields.name.errors}
          inputProps={{
            ...getInputProps(fields.name, { type: "text" }),
            maxLength: PHASE_NAME_MAX,
            placeholder: "npr. Krovna konstrukcija",
          }}
        />
        <SelectField
          label="Status"
          errors={fields.status.errors}
          selectProps={{
            ...getSelectProps(fields.status),
            onChange: (event) => {
              if (event.currentTarget.value === "completed") setEndsOn(endedBy(endsOn));
            },
          }}
        >
          {PHASE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {PHASE_STATUS_LABEL[status]}
            </option>
          ))}
        </SelectField>
        <Field
          label={completed ? "Datum završetka" : "Planirani završetak (nije obavezno)"}
          errors={fields.endsOn.errors}
          inputProps={{
            ...dateProps,
            ref: endsOnRef,
            value: endsOn,
            onChange: (event) => setEndsOn(event.currentTarget.value),
          }}
        />
        <TextareaField
          label="Opis (nije obavezno)"
          errors={fields.description.errors}
          textareaProps={{
            ...getTextareaProps(fields.description),
            maxLength: PHASE_DESCRIPTION_MAX,
            rows: 4,
          }}
        />
      </div>

      <FormActions sticky>
        {phase ? <DeletePhaseButton phase={phase} /> : null}
        <Button type="button" variant="ghost" className="min-h-11" onClick={onCancel}>
          Odustani
        </Button>
        <Button type="submit" className="min-h-11" disabled={submitting}>
          {submitting ? "Spremanje…" : phase ? "Spremi izmjene" : "Dodaj fazu"}
        </Button>
      </FormActions>
    </EditorForm>
  );
}

/** A finished phase has ended by today; the editor can still change the day. */
function endedBy(endsOn: string): string {
  const today = getTodayYmd();

  return endsOn && endsOn <= today ? endsOn : today;
}

function DeletePhaseButton({ phase }: { phase: ProjectPhaseRow }) {
  const submit = useSubmit();

  return (
    <ConfirmAction
      title="Obrisati fazu?"
      description={
        <>
          Faza <strong className="text-foreground">"{phase.name}"</strong> bit će trajno uklonjena
          iz projekta.
        </>
      }
      confirmLabel="Obriši fazu"
      onConfirm={() =>
        void submit({ intent: PhaseIntents.Delete, id: phase.id }, { method: "post" })
      }
    >
      <Button type="button" variant="remove" className="mr-auto min-h-11">
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        Obriši
      </Button>
    </ConfirmAction>
  );
}
