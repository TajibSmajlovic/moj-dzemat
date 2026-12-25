import type { ComponentProps, ReactNode } from "react";

import { FieldFrame } from "#app/components/forms/field-frame";
import { Textarea } from "#app/components/ui/textarea";
import { cn } from "#app/lib/cn";

type TextareaFieldProps = {
  label: string;
  hint?: ReactNode;
  errors?: string[];
  className?: string;
  textareaProps: ComponentProps<typeof Textarea>;
};

export function TextareaField({
  label,
  hint,
  errors,
  className,
  textareaProps,
}: TextareaFieldProps) {
  return (
    <FieldFrame
      id={textareaProps.id}
      label={label}
      hint={hint}
      errors={errors}
      describedBy={textareaProps["aria-describedby"]}
      invalid={textareaProps["aria-invalid"]}
      className={className}
    >
      {(description) => (
        <Textarea
          {...textareaProps}
          {...description}
          className={cn(errors?.length && "border-destructive", textareaProps.className)}
        />
      )}
    </FieldFrame>
  );
}
