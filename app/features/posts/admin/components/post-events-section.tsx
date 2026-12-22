import type { FieldMetadata, FormMetadata } from "@conform-to/react";
import { getInputProps, getSelectProps } from "@conform-to/react";
import { CalendarDays, Plus, Trash2 } from "lucide-react";

import { Field } from "#app/components/forms/field";
import { ReminderTimingField } from "#app/components/forms/reminder-timing-field";
import { SelectField } from "#app/components/forms/select-field";
import { Button } from "#app/components/ui/button";
import {
  EVENT_PRAYERS,
  MAX_EVENTS_PER_POST,
  clockLabel,
  prayerLabel,
} from "#app/features/posts/post-event";
import { MAX_EVENT_LOCATION_LENGTH } from "#app/features/posts/post-event-schema";
import type { AdminPostEvent } from "#app/features/posts/post-events.server";
import type { PostFormInput } from "#app/features/posts/post-schema";
import { addDaysToYmd } from "#app/lib/date";
import { DZEMAT_LOCATION } from "#app/lib/maps";
import { reminderHint, ReminderTimingSchema } from "#app/lib/reminder";

/** One row as the browser's form fields hold it, before the schema reads it. */
type EventFormValue = Record<"day" | "time", string> &
  Partial<Record<"id" | "start" | "end" | "location", string>> &
  Pick<AdminPostEvent, "reminder">;

const FIRST_EVENT: EventFormValue = {
  day: "",
  time: "clock",
  location: DZEMAT_LOCATION?.address ?? "",
  reminder: "none",
};

export function toEventFormValue({
  id,
  day,
  time,
  location,
  reminder,
}: AdminPostEvent): EventFormValue {
  return {
    id,
    day,
    time: time.kind === "prayer" ? time.prayer : time.kind,
    start: time.kind === "clock" ? clockLabel(time.start) : undefined,
    end: time.kind === "clock" && time.end !== null ? clockLabel(time.end) : undefined,
    location: location ?? undefined,
    reminder,
  };
}

/**
   The post's event times. The buttons are not submit buttons: pressing Enter
   in a text field activates a form's first submit button, which must stay the
   one that saves the post.
 */
export function PostEventsSection({
  form,
  field,
  canSchedule,
  published,
}: {
  form: FormMetadata<PostFormInput>;
  field: FieldMetadata<PostFormInput["events"], PostFormInput>;
  /** Whether reminders can be sent; without that, the stored choices stay as they are. */
  canSchedule: boolean;
  published: boolean;
}) {
  const rows = field.getFieldList();
  const last = rows.at(-1);
  const savedEventChanged = rows.some((row) => isSavedEventChanged(row.getFieldset()));

  return (
    <section aria-label="Termini" className="border-border space-y-4 rounded-md border p-4">
      <header className="flex items-center justify-between gap-3">
        <h3 className="font-display flex items-center gap-2 text-sm font-semibold">
          <CalendarDays className="text-primary h-4 w-4" aria-hidden="true" />
          Termini
        </h3>
        <span className="text-muted-foreground text-xs">nije obavezno</span>
      </header>

      {rows.length > 0 ? (
        <ol className="space-y-4">
          {rows.map((row, index) => (
            <EventRow
              key={row.key}
              row={row}
              number={index + 1}
              canSchedule={canSchedule}
              published={published}
              onRemove={() => form.remove({ name: field.name, index })}
            />
          ))}
        </ol>
      ) : null}

      {savedEventChanged ? (
        <p role="status" className="text-primary text-sm font-medium">
          Promijenili ste termin. Provjerite i tekst i sliku objave.
        </p>
      ) : null}

      {rows.length < MAX_EVENTS_PER_POST ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() =>
            form.insert({
              name: field.name,
              defaultValue: last ? dayAfter(last.getFieldset()) : FIRST_EVENT,
            })
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {last ? "Dodaj još jedan termin" : "Dodaj termin"}
        </Button>
      ) : null}

      {field.errors?.length ? <p className="text-destructive text-xs">{field.errors[0]}</p> : null}

      <p className="text-muted-foreground text-xs">
        {last
          ? "Prikazuje se na vrhu objave i na početnoj. Ne morate ga ponavljati u tekstu."
          : "Dodajte termin ako objava najavljuje događaj. Prikazuje se u objavi i na početnoj."}
      </p>
    </section>
  );
}

type EventRowField = ReturnType<
  FieldMetadata<PostFormInput["events"], PostFormInput>["getFieldList"]
>[number];
type EventRowFields = ReturnType<EventRowField["getFieldset"]>;

function isSavedEventChanged({ id, day, time, start, end, location }: EventRowFields): boolean {
  return Boolean(id.value) && [day, time, start, end, location].some((field) => field.dirty);
}

/**
   Another day of the same event: everything stays, the day moves by one. The
   reminder does not, because one is usually enough for the whole event.
 */
function dayAfter({ day, time, start, end, location }: EventRowFields): EventFormValue {
  return {
    day: addDaysToYmd(day.value ?? "", 1),
    time: time.value ?? "clock",
    start: start.value,
    end: end.value,
    location: location.value,
    reminder: "none",
  };
}

function EventRow({
  row,
  number,
  canSchedule,
  published,
  onRemove,
}: {
  row: EventRowField;
  number: number;
  canSchedule: boolean;
  published: boolean;
  onRemove: () => void;
}) {
  const fields = row.getFieldset();
  const { key: idKey, ...idProps } = getInputProps(fields.id, { type: "hidden" });
  const { key: timeKey, ...timeProps } = getSelectProps(fields.time);

  return (
    <li>
      <fieldset className="bg-muted/40 min-w-0 space-y-4 rounded-xl border p-3.5 sm:p-4">
        <legend className="sr-only">{`Termin ${number}`}</legend>
        {fields.id.value ? <input key={idKey} {...idProps} /> : null}

        <div className="flex items-center justify-between gap-3">
          <p aria-hidden="true" className="text-sm font-medium">{`Termin ${number}`}</p>
          <Button
            type="button"
            variant="remove"
            size="icon"
            aria-label={`Ukloni termin ${number}`}
            onClick={onRemove}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <EventField label="Datum" field={fields.day} type="date" />
          <SelectField
            key={timeKey}
            label="Vrijeme"
            errors={fields.time.errors}
            selectProps={timeProps}
          >
            <option value="clock">Tačno vrijeme</option>
            <optgroup label="Poslije namaza">
              {EVENT_PRAYERS.map((prayer) => (
                <option key={prayer} value={prayer}>
                  {sentenceStart(prayerLabel(prayer))}
                </option>
              ))}
            </optgroup>
            <option value="unstated">Bez navedenog vremena</option>
          </SelectField>

          {fields.time.value === "clock" ? (
            <>
              <EventField label="Od" field={fields.start} type="time" />
              <EventField label="Do (nije obavezno)" field={fields.end} type="time" />
            </>
          ) : null}
        </div>

        <EventField
          label="Mjesto (nije obavezno)"
          field={fields.location}
          type="text"
          maxLength={MAX_EVENT_LOCATION_LENGTH}
        />

        {canSchedule ? <EventReminderField fields={fields} published={published} /> : null}
      </fieldset>
    </li>
  );
}

function EventReminderField({
  fields: { reminder, day },
  published,
}: {
  fields: EventRowFields;
  published: boolean;
}) {
  const hint = reminderHint({
    date: day.value ?? "",
    timing: ReminderTimingSchema.catch("none").parse(reminder.value),
    now: new Date(),
  });

  return (
    <ReminderTimingField
      label="Podsjetnik pretplatnicima"
      hint={hint && !published ? `${hint} Do tada objava mora biti objavljena.` : hint}
      field={reminder}
    />
  );
}

function EventField({
  label,
  field,
  type,
  maxLength,
}: {
  label: string;
  field: EventRowFields["day" | "start" | "end" | "location"];
  type: "date" | "time" | "text";
  maxLength?: number;
}) {
  const { key, ...inputProps } = getInputProps(field, { type });

  return (
    <Field
      key={key}
      label={label}
      errors={field.errors}
      inputProps={{ ...inputProps, maxLength, autoComplete: "off" }}
    />
  );
}

function sentenceStart(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
