import { useRef, type ComponentProps } from "react";

import type { FieldMetadata, FormMetadata } from "@conform-to/react";
import { getInputProps } from "@conform-to/react";
import { Minus, Plus } from "lucide-react";

import { FieldFrame } from "#app/components/forms/field-frame";
import { useOwnField } from "#app/components/forms/use-own-field";
import { Button } from "#app/components/ui/button";
import { Input } from "#app/components/ui/input";
import { peopleLabel } from "#app/features/posts/signups/signup";
import type { SignupInput } from "#app/features/posts/signups/signup-schema";

type PeopleFieldProps = {
  form: FormMetadata<SignupInput>;
  field: FieldMetadata<string, SignupInput>;
  /** The most this sign-up can have now. */
  most: number;
};

/** How many people come. Typing always works; the buttons save older visitors the keyboard. */
export function PeopleField({ form, field: formField, most }: PeopleFieldProps) {
  const field = useOwnField(formField);
  const inputRef = useRef<HTMLInputElement>(null);
  const { key, ...inputProps } = getInputProps(field, { type: "text" });
  const count = Number(field.value) || 0;

  const change = (step: number) => {
    // The page can hold a number typed before it loaded, which the form does not know.
    const shown = Math.trunc(Number(inputRef.current?.value)) || 0;
    const value = String(Math.max(1, Math.min(most, shown + step)));

    form.update({ name: field.name, value });
  };

  return (
    <FieldFrame
      id={inputProps.id}
      label="Koliko vas dolazi?"
      hint="Ubrojite sebe i djecu."
      errors={field.errors}
      describedBy={inputProps["aria-describedby"]}
      invalid={inputProps["aria-invalid"]}
      centered
    >
      {(description) => (
        <div className="border-input dark:bg-input/30 has-[input:focus-visible]:not-has-aria-invalid:border-ring ring-ring has-aria-invalid:border-destructive has-aria-invalid:ring-destructive flex overflow-hidden rounded-md border shadow-xs has-[input:focus-visible]:ring-1">
          <StepButton label="Jedna osoba manje" disabled={count <= 1} onClick={() => change(-1)}>
            <Minus className="size-5" aria-hidden="true" />
          </StepButton>
          <Input
            key={key}
            {...inputProps}
            {...description}
            ref={inputRef}
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            className="h-12 flex-1 rounded-none border-0 px-1 text-center text-lg font-semibold tabular-nums shadow-none focus-visible:ring-0 md:text-lg dark:bg-transparent"
          />
          <StepButton label="Jedna osoba više" disabled={count >= most} onClick={() => change(1)}>
            <Plus className="size-5" aria-hidden="true" />
          </StepButton>
          <output className="sr-only">{count > 0 ? peopleLabel(count) : null}</output>
        </div>
      )}
    </FieldFrame>
  );
}

/**
   Invisible until the page has loaded, because it does nothing before that.
   Enlarged text stops growing it where the number would have no room on a phone.
 */
function StepButton({ label, ...props }: { label: string } & ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      variant="soft"
      aria-label={label}
      className="h-12 w-[min(4rem,20vw)] rounded-none focus-visible:ring-inset [html[data-hydrated=false]_&]:invisible"
      {...props}
    />
  );
}
