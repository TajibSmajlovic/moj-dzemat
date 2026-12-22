import type { FieldMetadata, FormMetadata } from "@conform-to/react";
import { getInputProps, getSelectProps } from "@conform-to/react";
import { CalendarDays, Plus, Trash2 } from "lucide-react";

import { Field } from "#app/components/forms/field";
import { SelectField } from "#app/components/forms/select-field";
import { Button } from "#app/components/ui/button";
import {
  EVENT_PRAYERS,
  MAX_EVENTS_PER_POST,
  clockLabel,
  prayerLabel,
  type PostEvent,
} from "#app/features/posts/post-event";
import { MAX_EVENT_LOCATION_LENGTH } from "#app/features/posts/post-event-schema";
import type { PostFormInput } from "#app/features/posts/post-schema";
import { dateToYmd, ymdToUtcDate } from "#app/lib/date";
import { DZEMAT_LOCATION } from "#app/lib/maps";
import { DAY_MS } from "#app/lib/time";

/** One row as the browser's form fields hold it, before the schema reads it. */
type EventFormValue = Record<"day" | "time", string> &
  Partial<Record<"id" | "start" | "end" | "location", string>>;

const FIRST_EVENT: EventFormValue = {
  day: "",
  time: "clock",
  location: DZEMAT_LOCATION?.address ?? "",
};

export function toEventFormValue({ id, day, time, location }: PostEvent): EventFormValue {
  return {
    id,
    day,
    time: time.kind === "prayer" ? time.prayer : time.kind,
    start: time.kind === "clock" ? clockLabel(time.start) : undefined,
    end: time.kind === "clock" && time.end !== null ? clockLabel(time.end) : undefined,
    location: location ?? undefined,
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
}: {
  form: FormMetadata<PostFormInput>;
  field: FieldMetadata<PostFormInput["events"], PostFormInput>;
}) {
  const rows = field.getFieldList();
  const last = rows.at(-1);
  const savedEventChanged = rows.some((row) => row.getFieldset().id.value && row.dirty);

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

/** Another day of the same event: everything stays, the day moves by one. */
function dayAfter({ day, time, start, end, location }: EventRowFields): EventFormValue {
  const date = ymdToUtcDate(day.value ?? "");

  return {
    day: date ? dateToYmd(date.getTime() + DAY_MS) : "",
    time: time.value ?? "clock",
    start: start.value,
    end: end.value,
    location: location.value,
  };
}

function EventRow({
  row,
  number,
  onRemove,
}: {
  row: EventRowField;
  number: number;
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
            variant="ghost"
            size="icon"
            aria-label={`Ukloni termin ${number}`}
            onClick={onRemove}
            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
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
      </fieldset>
    </li>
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
