import { useRef } from "react";

import type { Submission } from "@conform-to/react";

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

  const markTouched = () => {
    touchedRef.current = true;
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <input type="hidden" name={name} value={value} />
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
          value={value}
          onChange={(html) => {
            if (touchedRef.current) onEdit(html);
          }}
          placeholder={placeholder}
        />
      </div>
      <p id={errorId} aria-live="polite" className="text-destructive text-xs empty:hidden">
        {errors?.[0]}
      </p>
    </div>
  );
}
