import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { Form, useBeforeUnload, useBlocker } from "react-router";

import {
  AlertDialogCancel,
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "#app/components/ui/alert-dialog";
import { Button } from "#app/components/ui/button";

type EditorFormProps = ComponentProps<typeof Form> & {
  trackField?: (name: string, value: FormDataEntryValue) => boolean;
};

// Compare the values the editor would submit, including rich text and files.
// Template defaults are already present when the form mounts.
function submittedValues(data: FormData, track: EditorFormProps["trackField"]) {
  const entries = [...data].filter(([name, value]) => !track || track(name, value));
  const values = entries.map(([name, value]) =>
    typeof value === "string"
      ? [name, value]
      : [name, value.name, value.size, value.size ? value.lastModified : 0],
  );

  return JSON.stringify(values);
}

// A form on an index route submits to `?index`, which is still the page being edited.
function pageSearch(search: string): string {
  const params = new URLSearchParams(search);

  params.delete("index");

  return params.toString();
}

export function EditorForm({ trackField, ...props }: EditorFormProps) {
  // Radix attaches its checkbox inputs once the controls know their parent form.
  // Capture the submitted fields in that render, after the form ref is attached.
  const [form, setForm] = useState<HTMLFormElement | null>(null);
  const baselineRef = useRef<FormData | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (form) baselineRef.current = new FormData(form);
  }, [form]);

  function changed() {
    const baseline = baselineRef.current;

    if (!form || !baseline) return false;

    return (
      submittedValues(new FormData(form), trackField) !== submittedValues(baseline, trackField)
    );
  }

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (currentLocation.pathname !== nextLocation.pathname ||
        pageSearch(currentLocation.search) !== pageSearch(nextLocation.search)) &&
      changed(),
  );

  useBeforeUnload((event) => {
    if (!changed()) return;
    event.preventDefault();
  });

  return (
    <>
      <Form {...props} ref={setForm} />
      {blocker.state === "blocked" && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) blocker.reset();
          }}
        >
          <AlertDialogContent
            onOpenAutoFocus={() => {
              returnFocusRef.current =
                document.activeElement instanceof HTMLElement ? document.activeElement : null;
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              returnFocusRef.current?.focus();
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Odbaciti nesačuvane izmjene?</AlertDialogTitle>
              <AlertDialogDescription>
                Ako napustite obrazac, izgubit ćete izmjene koje niste sačuvali.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel asChild>
                <Button variant="outline">Nastavi uređivati</Button>
              </AlertDialogCancel>
              <Button variant="destructive" onClick={blocker.proceed}>
                Odbaci izmjene
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
