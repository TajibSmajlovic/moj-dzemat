import { useEffect, useEffectEvent, useRef } from "react";

import { Field } from "#app/components/forms/field";
import { SelectField } from "#app/components/forms/select-field";
import { formatYmdWithWeekday, getTodayYmd } from "#app/lib/date";
import {
  END_DATE_OPTIONS,
  changeEndDateOption,
  endDateFormValue,
  isEndDateOption,
  type EndDateChoice,
  type EndDateOption,
} from "#app/lib/end-date";

const OPTION_LABEL: Record<EndDateOption, string> = {
  "7": "7 dana",
  "30": "30 dana",
  date: "Do određenog datuma",
  none: "Bez vremenskog ograničenja",
};

type EndDateFieldProps = {
  id: string;
  /** Submits the last day as `YYYY-MM-DD`, or `none`. Parse it with `EndDateSchema`. */
  name: string;
  label: string;
  choice: EndDateChoice;
  onChange: (choice: EndDateChoice) => void;
  errors?: string[];
};

/** Asks how long something stays on show and names its last day before saving. */
export function EndDateField({ id, name, label, choice, onChange, errors }: EndDateFieldProps) {
  const optionRef = useRef<HTMLSelectElement>(null);
  const dayRef = useRef<HTMLInputElement>(null);
  const lastDay = formatYmdWithWeekday(choice.day);

  // An editor can change these fields before the page has loaded. React keeps what they
  // show but not in its state, and the next render would quietly restore the old day.
  const adoptShownChoice = useEffectEvent(() => {
    const option = optionRef.current?.value;
    const day = dayRef.current?.value ?? choice.day;

    if (option && isEndDateOption(option) && option !== choice.option) {
      onChange(changeEndDateOption({ ...choice, day }, option));
    } else if (day !== choice.day) {
      onChange({ ...choice, day });
    }
  });

  useEffect(() => {
    adoptShownChoice();
  }, []);

  return (
    <div className="space-y-3">
      <SelectField
        label={label}
        selectProps={{
          ref: optionRef,
          id: `${id}-option`,
          // The longest option must fit the narrow settings panel.
          className: "pr-8",
          value: choice.option,
          onChange: ({ currentTarget: { value } }) => {
            if (isEndDateOption(value)) onChange(changeEndDateOption(choice, value));
          },
        }}
      >
        {END_DATE_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {OPTION_LABEL[option]}
          </option>
        ))}
      </SelectField>

      {choice.option === "date" ? (
        <Field
          label="Posljednji dan"
          errors={errors}
          inputProps={{
            ref: dayRef,
            id,
            name,
            type: "date",
            min: getTodayYmd(),
            value: choice.day,
            onChange: (event) => onChange({ ...choice, day: event.currentTarget.value }),
          }}
        />
      ) : (
        <input type="hidden" name={name} value={endDateFormValue(choice)} />
      )}

      <p role="status" className="text-muted-foreground text-xs text-pretty">
        {choice.option === "none" ? "Ostaje dok je sami ne uklonite." : null}
        {choice.option === "date" ? lastDay : null}
        {choice.option === "7" || choice.option === "30" ? `Posljednji dan: ${lastDay}` : null}
      </p>
    </div>
  );
}
