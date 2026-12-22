import { useState } from "react";
import { Form, Link, useFetcher } from "react-router";

import {
  getFormProps,
  getInputProps,
  getSelectProps,
  getTextareaProps,
  useForm,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { EmptyState } from "#app/components/admin/empty-state";
import { IconActionButton } from "#app/components/admin/icon-action-button";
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
import { PhaseStatusBadge } from "#app/features/projects/components/phase-status-badge";
import { phaseDateText } from "#app/features/projects/project-progress";
import {
  PHASE_DESCRIPTION_MAX,
  PHASE_NAME_MAX,
  ProjectPhaseSchema,
} from "#app/features/projects/project-schema";
import { PHASE_STATUSES, PHASE_STATUS_LABEL } from "#app/features/projects/project-status";
import { dateToYmd, getTodayYmd } from "#app/lib/date";
import { IntentInput } from "#app/lib/intent";

type PhaseListProps = {
  phases: ProjectPhaseRow[];
  editHref: (phaseId: string) => string;
};

export function PhaseList({ phases, editHref }: PhaseListProps) {
  if (phases.length === 0) {
    return (
      <EmptyState
        heading="Još nema faza"
        description="Faze pokazuju dokle su radovi stigli, npr. Projekat i dozvole, Temelji, Krov."
      />
    );
  }

  const ids = phases.map(({ id }) => id);

  return (
    <AdminPanel>
      <ol className="divide-border divide-y" aria-label="Faze projekta">
        {phases.map((phase, index) => (
          <PhaseRow
            key={phase.id}
            phase={phase}
            editHref={editHref(phase.id)}
            orderIfMovedUp={index > 0 ? swapped(ids, index - 1) : null}
            orderIfMovedDown={index < ids.length - 1 ? swapped(ids, index) : null}
          />
        ))}
      </ol>
    </AdminPanel>
  );
}

/** The ids with the ones at `index` and `index + 1` exchanged. */
function swapped(ids: string[], index: number): string[] {
  const [first, second] = ids.slice(index, index + 2);

  return first && second ? [...ids.slice(0, index), second, first, ...ids.slice(index + 2)] : ids;
}

function PhaseRow({
  phase,
  editHref,
  orderIfMovedUp,
  orderIfMovedDown,
}: {
  phase: ProjectPhaseRow;
  editHref: string;
  orderIfMovedUp: string[] | null;
  orderIfMovedDown: string[] | null;
}) {
  const formId = `delete-phase-${phase.id}`;
  const date = phaseDateText(phase);

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        <h2 className="font-medium wrap-anywhere">{phase.name}</h2>
        <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
          <PhaseStatusBadge status={phase.status} />
          {date}
        </div>
        {phase.description ? (
          <p className="text-muted-foreground text-sm wrap-anywhere whitespace-pre-line">
            {phase.description}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <MoveButton name={phase.name} direction="up" order={orderIfMovedUp} />
        <MoveButton name={phase.name} direction="down" order={orderIfMovedDown} />
        <IconActionButton
          label={`Uredi "${phase.name}"`}
          tone="primary"
          className="size-11"
          asChild
        >
          <Link to={editHref} preventScrollReset>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Link>
        </IconActionButton>
        <Form id={formId} method="post">
          <IntentInput intent={PhaseIntents.Delete} />
          <input type="hidden" name="id" value={phase.id} />
          <ConfirmAction
            form={formId}
            title="Obrisati fazu?"
            description={
              <>
                Faza <strong className="text-foreground">"{phase.name}"</strong> bit će trajno
                uklonjena iz projekta.
              </>
            }
            confirmLabel="Obriši fazu"
          >
            <IconActionButton
              label={`Obriši "${phase.name}"`}
              tone="destructive"
              className="size-11"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </IconActionButton>
          </ConfirmAction>
        </Form>
      </div>
    </li>
  );
}

function MoveButton({
  name,
  direction,
  order,
}: {
  name: string;
  direction: "up" | "down";
  order: string[] | null;
}) {
  const fetcher = useFetcher();
  const Icon = direction === "up" ? ArrowUp : ArrowDown;

  return (
    <fetcher.Form method="post">
      <IntentInput intent={PhaseIntents.Reorder} />
      <input type="hidden" name="order" value={order?.join(",") ?? ""} />
      <IconActionButton
        type="submit"
        label={direction === "up" ? `Pomjeri "${name}" gore` : `Pomjeri "${name}" dole`}
        disabled={!order || fetcher.state !== "idle"}
        className="size-11"
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </IconActionButton>
    </fetcher.Form>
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
    defaultValue: {
      name: phase?.name ?? "",
      description: phase?.description ?? "",
      status: phase?.status ?? "planned",
    },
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
              const today = getTodayYmd();

              // A finished phase has ended by today; the editor can still change the day.
              if (event.currentTarget.value === "completed" && (!endsOn || endsOn > today)) {
                setEndsOn(today);
              }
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
