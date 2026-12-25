import { Field } from "#app/components/forms/field";
import { SelectField } from "#app/components/forms/select-field";
import { useEarlyEdit } from "#app/components/forms/use-early-edit";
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
  const lastDay = formatYmdWithWeekday(choice.day);

  const changeDay = (day: string) => onChange({ ...choice, day });

  const changeOption = (option: string) => {
    if (isEndDateOption(option)) onChange(changeEndDateOption(choice, option));
  };

  // The option comes last, so it wins when both changed before the page loaded.
  const dayRef = useEarlyEdit<HTMLInputElement>(choice.day, changeDay);
  const optionRef = useEarlyEdit<HTMLSelectElement>(choice.option, changeOption);

  return (
    <div className="space-y-5">
      <SelectField
        label={label}
        selectProps={{
          ref: optionRef,
          id: `${id}-option`,
          // The longest option must fit the narrow settings panel.
          className: "pr-8",
          value: choice.option,
          onInput: (event) => changeOption(event.currentTarget.value),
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
            onChange: (event) => changeDay(event.currentTarget.value),
          }}
        />
      ) : (
        <input type="hidden" name={name} value={endDateFormValue(choice)} />
      )}

      <p role="status" className="text-muted-foreground text-xs text-pretty">
        {choice.option === "none" ? "Ostaje dok je sami ne uklonite." : null}
        {choice.option === "date" ? lastDay || "Ostaje do kraja tog dana." : null}
        {choice.option === "7" || choice.option === "30" ? `Posljednji dan: ${lastDay}` : null}
      </p>
    </div>
  );
}
