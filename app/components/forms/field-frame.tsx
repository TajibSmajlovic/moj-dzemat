import { useId, type AriaAttributes, type ComponentProps, type ReactNode } from "react";

import { Label } from "#app/components/ui/label";
import { cn } from "#app/lib/cn";

type ControlDescription = Pick<AriaAttributes, "aria-describedby" | "aria-invalid"> & {
  id: string;
};

type FieldFrameProps = {
  id?: string;
  label: string;
  hint?: ReactNode;
  errors?: string[];
  describedBy?: string;
  invalid?: AriaAttributes["aria-invalid"];
  /** For a control that is centred itself, such as a counter. */
  centered?: boolean;
  className?: string;
  children: (description: ControlDescription) => ReactNode;
};

export function FieldFrame({
  id,
  label,
  hint,
  errors,
  describedBy,
  invalid,
  centered = false,
  className,
  children,
}: FieldFrameProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = errors?.length ? `${controlId}-error` : undefined;
  const descriptions = [
    ...new Set(
      [describedBy, hintId, errorId].filter(Boolean).join(" ").split(/\s+/).filter(Boolean),
    ),
  ];

  return (
    <div className={cn("flex flex-col gap-1.5 pb-1", centered && "text-center", className)}>
      <Label htmlFor={controlId} className={cn(centered && "justify-center")}>
        {label}
      </Label>
      {children({
        id: controlId,
        "aria-invalid": errorId ? true : invalid,
        "aria-describedby": descriptions.join(" ") || undefined,
      })}
      {hint ? (
        <p id={hintId} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
      {errorId ? <FieldError id={errorId}>{errors?.[0]}</FieldError> : null}
    </div>
  );
}

/**
   Fills the space that already separates two fields, so nothing moves when it
   appears. Only a second line needs more room. The field needs `gap-1.5` and at
   least 20px below it, its own padding included. With `space-y`, the margin above
   the error would change too, and reduced motion turns that into a visible jump.
 */
export function FieldError({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-destructive -mt-1 -mb-4.5 text-xs", className)} {...props} />;
}
