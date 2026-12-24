import { useEffect, useRef, useState, type ReactNode } from "react";

import type { FieldMetadata, FormMetadata } from "@conform-to/react";
import { getSelectProps } from "@conform-to/react";
import { CalendarCheck } from "lucide-react";

import { SelectField } from "#app/components/forms/select-field";
import { useEarlyEdit } from "#app/components/forms/use-early-edit";
import { useOwnField } from "#app/components/forms/use-own-field";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { Button } from "#app/components/ui/button";
import type { SavedEvent } from "#app/features/posts/admin/components/moved-event-note";
import { NewEventSignups } from "#app/features/posts/admin/components/new-event-signups";
import { PostEventsSection } from "#app/features/posts/admin/components/post-events-section";
import { FIRST_EVENT } from "#app/features/posts/admin/post-event-form";
import type { PostFormInput } from "#app/features/posts/post-schema";
import {
  isPostType,
  POST_TYPE_DATES,
  POST_TYPE_LABEL,
  POST_TYPES,
  type PostTypeValue,
} from "#app/features/posts/post-type";

type PostTypeAndDatesProps = {
  form: FormMetadata<PostFormInput>;
  fields: {
    type: FieldMetadata<string, PostFormInput>;
    events: FieldMetadata<PostFormInput["events"], PostFormInput>;
    signups: FieldMetadata<PostFormInput["signups"], PostFormInput>;
  };
  type: PostTypeValue;
  onTypeChange: (type: PostTypeValue) => void;
  saved: SavedEvent | undefined;
  canSchedule: boolean;
  publishes: boolean;
  /** The title, which stands above the type. */
  children: ReactNode;
};

/** The type of the post and, for a type that people come to, when and where. */
export function PostTypeAndDates({
  form,
  fields,
  type,
  onTypeChange,
  saved,
  canSchedule,
  publishes,
  children,
}: PostTypeAndDatesProps) {
  const events = useOwnField(fields.events);
  const rows = events.getFieldList();
  const [converted, setConverted] = useState(false);
  const datesRef = useRef<HTMLDivElement>(null);

  const changeType = (next: PostTypeValue) => {
    const [only, ...others] = rows;
    const blank = only && others.length === 0 && !only.getFieldset().day.value;

    if (next === "dogadjaj" && rows.length === 0) {
      form.insert({ name: events.name, defaultValue: FIRST_EVENT });
    } else if (next !== "dogadjaj" && blank) {
      form.remove({ name: events.name, index: 0 });
    }

    setConverted(false);
    onTypeChange(next);
  };

  // The button that asked is gone, so the next field takes over.
  useEffect(() => {
    if (converted) datesRef.current?.querySelector<HTMLInputElement>("input[type=date]")?.focus();
  }, [converted]);

  return (
    <>
      {type === "obavijest" && (!saved || rows.length > 0) ? (
        <EventSuggestion
          onConvert={() => {
            changeType("dogadjaj");
            setConverted(true);
          }}
        />
      ) : null}

      {children}
      <TypeField field={fields.type} type={type} onChange={changeType} />

      {POST_TYPE_DATES[type].most > 0 || rows.length > 0 ? (
        <div ref={datesRef}>
          <PostEventsSection
            form={form}
            field={fields.events}
            type={type}
            saved={saved}
            canSchedule={canSchedule}
            publishes={publishes}
          />
        </div>
      ) : null}

      {type === "dogadjaj" && !saved ? (
        <NewEventSignups form={form} field={fields.signups} events={fields.events} />
      ) : null}
    </>
  );
}

/** Announcements used to carry events, so whoever starts one that way is led to the right type. */
function EventSuggestion({ onConvert }: { onConvert: VoidFunction }) {
  return (
    <Alert role="status">
      <CalendarCheck aria-hidden="true" />
      <AlertDescription>
        <p className="text-foreground font-semibold">Ljudi dolaze na određen dan?</p>
        <p>Onda je to događaj: ima datum, mjesto i prijave.</p>
        <Button type="button" variant="link" className="min-h-11 px-0" onClick={onConvert}>
          Pretvori u događaj
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function TypeField({
  field: formField,
  type,
  onChange,
}: {
  field: FieldMetadata<string, PostFormInput>;
  type: PostTypeValue;
  onChange: (type: PostTypeValue) => void;
}) {
  const field = useOwnField(formField);
  const { defaultValue, ...selectProps } = getSelectProps(field);

  const changeType = (value: string) => {
    if (isPostType(value)) onChange(value);
  };

  const typeRef = useEarlyEdit<HTMLSelectElement>(type, changeType);

  return (
    <SelectField
      label="Vrsta"
      errors={field.errors}
      selectProps={{
        ...selectProps,
        ref: typeRef,
        value: type,
        onChange: (event) => changeType(event.currentTarget.value),
      }}
    >
      {POST_TYPES.map((value) => (
        <option key={value} value={value}>
          {POST_TYPE_LABEL[value]}
        </option>
      ))}
    </SelectField>
  );
}
