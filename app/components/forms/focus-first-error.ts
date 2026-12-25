import type { Submission } from "@conform-to/react";

/**
   Conform focuses only native inputs after a refused save. The rich editor and
   the event dates have none, so their element with the field's `id` takes the focus.
 */
export function focusFirstError(form: HTMLFormElement, submission: Submission<unknown>) {
  if (submission.status !== "error") return;

  const [name] = Object.keys(submission.error ?? {});

  const id = CSS.escape(`${form.id}-${name}`);

  form.querySelector<HTMLElement>(`#${id}`)?.focus();
}
