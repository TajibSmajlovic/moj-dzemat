import { useEffect, useRef } from "react";

import type { Submission } from "@conform-to/react";

import { FieldError } from "#app/components/forms/field-frame";
import { RichEditor } from "#app/components/forms/rich-editor";
import { Label } from "#app/components/ui/label";

type RichTextFieldProps = {
  id: string;
  name: string;
  label: string;
  errorId: string;
  errors?: string[];
  value: string;
  /** Called only for changes the person made. */
  onEdit: (html: string) => void;
  placeholder: string;
};

/** Conform can focus native inputs, but the value of a rich text field sits in a hidden one. */
export function focusRichTextError(
  form: HTMLFormElement,
  name: string,
  submission: Submission<unknown>,
) {
  if (submission.status === "error" && Object.keys(submission.error ?? {})[0] === name) {
    form.querySelector<HTMLElement>('[contenteditable="true"]')?.focus();
  }
}

/**
   The rich editor as a form field. Tiptap reports an update when it loads,
   because it rewrites the HTML it gets. Only updates after the person
   types, pastes, drops, or clicks in it count as their edit.
 */
export function RichTextField({
  id,
  name,
  label,
  errorId,
  errors,
  value,
  onEdit,
  placeholder,
}: RichTextFieldProps) {
  const touchedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const reportedRef = useRef(value);

  const markTouched = () => {
    touchedRef.current = true;
  };

  // A hidden input fires no event of its own, so Conform would keep an error after the fix.
  useEffect(() => {
    if (value === reportedRef.current) return;

    reportedRef.current = value;
    inputRef.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [value]);

  return (
    <div className="flex flex-col gap-1.5 pb-1">
      <Label htmlFor={id}>{label}</Label>
      <input ref={inputRef} type="hidden" name={name} value={value} />
      <div
        onKeyDownCapture={markTouched}
        onBeforeInputCapture={markTouched}
        onCompositionStartCapture={markTouched}
        onPasteCapture={markTouched}
        onDropCapture={markTouched}
        onPointerDownCapture={markTouched}
      >
        <RichEditor
          id={id}
          label={label}
          describedBy={errorId}
          invalid={Boolean(errors?.length)}
          value={value}
          onChange={(html) => {
            if (touchedRef.current) onEdit(html);
          }}
          placeholder={placeholder}
        />
      </div>
      {/* While empty, it takes back the gap above it. */}
      <FieldError
        id={errorId}
        aria-live="polite"
        className="transition-none empty:-mt-1.5 empty:mb-0"
      >
        {errors?.[0]}
      </FieldError>
    </div>
  );
}
