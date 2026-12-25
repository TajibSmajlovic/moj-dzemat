import type { FieldMetadata, FormMetadata } from "@conform-to/react";
import { getInputProps, getSelectProps } from "@conform-to/react";
import { CalendarDays, Plus, Trash2 } from "lucide-react";

import { FieldError } from "#app/components/forms/field-frame";
import { InputField } from "#app/components/forms/input-field";
import { ReminderTimingField } from "#app/components/forms/reminder-timing-field";
import { SelectField } from "#app/components/forms/select-field";
import { useOwnField } from "#app/components/forms/use-own-field";
import { Button } from "#app/components/ui/button";
import {
  MovedEventNote,
  type SavedEvent,
} from "#app/features/posts/admin/components/moved-event-note";
import {
  dayAfter,
  FIRST_EVENT,
  type EventRowField,
} from "#app/features/posts/admin/post-event-form";
import { EVENT_PRAYERS, prayerLabel, sentenceStart } from "#app/features/posts/post-event";
import { MAX_EVENT_LOCATION_LENGTH } from "#app/features/posts/post-event-schema";
import type { PostFormInput } from "#app/features/posts/post-schema";
import { POST_TYPE_DATES, type PostTypeValue } from "#app/features/posts/post-type";

type PostEventsSectionProps = {
  form: FormMetadata<PostFormInput>;
  field: FieldMetadata<PostFormInput["events"], PostFormInput>;
  type: PostTypeValue;
  saved?: SavedEvent;
  /** Whether reminders can be sent; without that, the stored choices stay as they are. */
  canSchedule: boolean;
  /** Whether saving publishes the post, so an event cannot lose its only date. */
  publishes: boolean;
};

/**
   When and where people come. The buttons are not submit buttons: pressing
   Enter in a text field activates a form's first submit button, which must
   stay the one that saves the post.
 */
export function PostEventsSection({
  form,
  field: formField,
  type,
  saved,
  canSchedule,
  publishes,
}: PostEventsSectionProps) {
  const field = useOwnField(formField);
  const rows = field.getFieldList();
  const last = rows.at(-1);
  const text = SECTION_TEXT[type === "dogadjaj" || type === "smrtovnica" ? type : "other"];
  const { most, required } = POST_TYPE_DATES[type];
  const add = () =>
    form.insert({
      name: field.name,
      defaultValue: last ? dayAfter(last.getFieldset()) : FIRST_EVENT,
    });

  return (
    <section
      aria-label={text.heading}
      className="bg-muted/40 @container min-w-0 space-y-4 rounded-xl border p-3.5 sm:p-4"
    >
      <h2 className="font-display flex items-center gap-2 text-base font-semibold">
        <CalendarDays className="text-primary size-5" aria-hidden="true" />
        {text.heading}
      </h2>

      {most === 0 ? (
        <p className="text-sm">
          Ova vrsta objave nema termin. Uklonite ga ili odaberite vrstu „Događaj“.
        </p>
      ) : null}

      {rows.length > 0 ? (
        <ol className="divide-border space-y-4 divide-y">
          {rows.map((row, index) => (
            <EventRow
              key={row.key}
              row={row}
              label={rows.length > 1 ? `Termin ${index + 1}` : null}
              canSchedule={canSchedule}
              publishes={publishes}
              onRemove={() => form.remove({ name: field.name, index })}
            />
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground text-sm">{text.empty}</p>
      )}

      {saved ? <MovedEventNote rows={rows} saved={saved} /> : null}

      {/* Always there, because a refused save moves the focus here before the text shows. */}
      <FieldError
        id={field.id}
        tabIndex={-1}
        aria-live="polite"
        className="-mt-3 -mb-1 transition-none outline-none empty:m-0 focus-visible:ring-0 focus-visible:ring-offset-0"
      >
        {field.errors?.[0]}
      </FieldError>

      <div className="flex flex-wrap items-center justify-between gap-x-4 empty:hidden">
        {rows.length < most ? (
          <Button
            type="button"
            variant="link"
            className="min-h-11 px-0 has-[>svg]:px-0"
            onClick={add}
          >
            <Plus aria-hidden="true" />
            {last ? "Još jedan termin" : text.add}
          </Button>
        ) : null}
        {rows.length === 1 && !(required && publishes) ? (
          <Button
            type="button"
            variant="remove"
            className="-mx-3 min-h-11 px-3"
            onClick={() => form.remove({ name: field.name, index: 0 })}
          >
            {text.remove}
          </Button>
        ) : null}
      </div>
    </section>
  );
}

const SECTION_TEXT = {
  dogadjaj: {
    heading: "Kada i gdje",
    empty: "Događaj bez datuma ostaje neobjavljen. Upišite datum kad ga budete znali.",
    add: "Upiši datum",
    remove: "Datum još ne znam",
  },
  smrtovnica: {
    heading: "Dženaza",
    empty: "Ako upišete dženazu, prikazuje se u objavi i na početnoj. Nije obavezno.",
    add: "Upiši dženazu",
    remove: "Ukloni dženazu",
  },
  other: {
    heading: "Termin",
    empty: "",
    add: "",
    remove: "Ukloni termin",
  },
} as const;

function EventRow({
  row,
  label,
  canSchedule,
  publishes,
  onRemove,
}: {
  row: EventRowField;
  /** Tells several dates apart. */
  label: string | null;
  canSchedule: boolean;
  publishes: boolean;
  onRemove: VoidFunction;
}) {
  const fields = useOwnField(row).getFieldset();
  const { key: idKey, ...idProps } = getInputProps(fields.id, { type: "hidden" });
  const { key: timeKey, ...timeProps } = getSelectProps(fields.time);

  return (
    <li className="pb-4 last:pb-0">
      <fieldset className="min-w-0 space-y-5">
        {fields.id.value ? <input key={idKey} {...idProps} /> : null}

        {label ? (
          <>
            <legend className="sr-only">{label}</legend>
            <div className="flex min-h-11 items-center justify-between gap-3">
              <p aria-hidden="true" className="text-sm font-medium">
                {label}
              </p>
              <Button
                type="button"
                variant="remove"
                size="icon"
                className="size-11"
                aria-label={`Ukloni: ${label}`}
                onClick={onRemove}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </>
        ) : null}

        <div className="grid items-start gap-5 @md:grid-cols-2">
          <InputField label="Datum" field={fields.day} type="date" />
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
              <InputField label="Od" field={fields.start} type="time" />
              <InputField label="Do (nije obavezno)" field={fields.end} type="time" />
            </>
          ) : null}
        </div>

        <InputField
          label="Mjesto (nije obavezno)"
          field={fields.location}
          type="text"
          maxLength={MAX_EVENT_LOCATION_LENGTH}
        />

        {canSchedule ? (
          <ReminderTimingField
            label="Podsjetnik pretplatnicima"
            field={fields.reminder}
            event={{
              date: fields.day.value,
              condition: publishes ? undefined : "Do tada objava mora biti objavljena.",
            }}
          />
        ) : null}
      </fieldset>
    </li>
  );
}
