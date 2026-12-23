import type { ComponentProps, ReactNode } from "react";

import { Checkbox } from "#app/components/ui/checkbox";
import { Label } from "#app/components/ui/label";
import { cn } from "#app/lib/cn";

type CheckboxFieldProps = {
  id: string;
  name?: string;
  label: string;
  description?: ReactNode;
  errors?: string[];
  /** Extra content inside the frame, such as a preview of what the option sends. */
  children?: ReactNode;
} & Pick<
  ComponentProps<typeof Checkbox>,
  "checked" | "defaultChecked" | "onCheckedChange" | "disabled"
>;

/** A framed checkbox whose whole label row is a touch-friendly target. */
export function CheckboxField({
  id,
  name,
  label,
  description,
  errors,
  children,
  ...checkbox
}: CheckboxFieldProps) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = errors?.length ? `${id}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(" ");

  return (
    <div
      className={cn(
        "border-border/70 space-y-3 rounded-xl border p-3.5",
        errorId && "border-destructive",
      )}
    >
      <div className="flex items-start">
        <Checkbox
          id={id}
          name={name}
          value="on"
          className="mt-0.5"
          aria-invalid={errorId ? true : undefined}
          aria-describedby={describedBy || undefined}
          {...checkbox}
        />
        <div className="min-w-0 flex-1 space-y-1 *:pl-3">
          <Label htmlFor={id} className="min-h-5 cursor-pointer text-sm font-medium">
            {label}
          </Label>
          {description ? (
            <p id={descriptionId} className="text-muted-foreground text-xs leading-5">
              {description}
            </p>
          ) : null}
          {errorId ? (
            <p id={errorId} className="text-destructive text-xs">
              {errors?.[0]}
            </p>
          ) : null}
        </div>
      </div>
      {children}
    </div>
  );
}
