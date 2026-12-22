import { useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";

import { getFormProps, useForm, type SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { Pin, Star } from "lucide-react";

import { IconActionButton } from "#app/components/admin/icon-action-button";
import { EndDateField } from "#app/components/forms/end-date-field";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "#app/components/ui/alert-dialog";
import { Button } from "#app/components/ui/button";
import { useFetcherToast } from "#app/components/ui/sonner";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import type { HighlightKind } from "#app/features/posts/post-highlight";
import { HighlightFormSchema } from "#app/features/posts/post-schema";
import { presetEndDate } from "#app/lib/end-date";
import { IntentInput } from "#app/lib/intent";
import { hasSuccessToast } from "#app/lib/toast";

const HIGHLIGHT = {
  featured: {
    icon: Star,
    tone: "secondary",
    turnOn: { intent: PostAdminIntents.Feature, label: "Istakni" },
    turnOff: { intent: PostAdminIntents.Unfeature, label: "Ukloni istaknuto" },
    title: "Istakni objavu",
  },
  pinned: {
    icon: Pin,
    tone: "primary",
    turnOn: { intent: PostAdminIntents.Pin, label: "Stavi na vrh" },
    turnOff: { intent: PostAdminIntents.Unpin, label: "Ukloni sa vrha" },
    title: "Stavi objavu na vrh",
  },
} as const;

type HighlightButtonProps = {
  kind: HighlightKind;
  post: { id: string; title: string };
  /** Running today. An expired highlight is off. */
  active: boolean;
  className?: string;
};

/** Turns a highlight off at once, or asks for its last day before turning it on. */
export function HighlightButton({ kind, post, active, className }: HighlightButtonProps) {
  const { icon: Icon, tone, turnOn, turnOff } = HIGHLIGHT[kind];
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [choosing, setChoosing] = useState(false);
  const removal = useFetcher();

  useFetcherToast(removal);

  const shown = active && removal.state === "idle";

  return (
    <>
      <IconActionButton
        ref={buttonRef}
        label={shown ? turnOff.label : turnOn.label}
        tone={tone}
        active={shown}
        aria-pressed={shown}
        aria-haspopup={shown ? undefined : "dialog"}
        className={className}
        onClick={() => {
          if (active) {
            void removal.submit({ intent: turnOff.intent, id: post.id }, { method: "post" });
          } else {
            setChoosing(true);
          }
        }}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </IconActionButton>

      <AlertDialog open={choosing} onOpenChange={setChoosing}>
        <AlertDialogContent
          className="border-border max-w-sm"
          onOpenAutoFocus={(event) => {
            // The question comes first; an alert dialog would focus "Odustani".
            event.preventDefault();

            if (event.currentTarget instanceof HTMLElement) {
              event.currentTarget.querySelector("select")?.focus();
            }
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            buttonRef.current?.focus();
          }}
        >
          <HighlightForm kind={kind} post={post} onSaved={() => setChoosing(false)} />
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function HighlightForm({
  kind,
  post,
  onSaved,
}: Pick<HighlightButtonProps, "kind" | "post"> & { onSaved: VoidFunction }) {
  const { turnOn, title } = HIGHLIGHT[kind];
  const fetcher = useFetcher<{ result?: SubmissionResult<string[]> }>();
  const [choice, setChoice] = useState(() => presetEndDate("30"));
  const [form, fields] = useForm({
    id: `${kind}-${post.id}`,
    lastResult: fetcher.data?.result ?? null,
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: HighlightFormSchema });
    },
  });
  const saved = fetcher.state === "idle" && hasSuccessToast(fetcher.data);

  useFetcherToast(fetcher);

  useEffect(() => {
    if (saved) onSaved();
  }, [saved, onSaved]);

  return (
    <fetcher.Form method="post" {...getFormProps(form)} className="grid gap-5">
      <IntentInput intent={turnOn.intent} />
      <input type="hidden" name="id" value={post.id} />

      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription className="wrap-anywhere">{post.title}</AlertDialogDescription>
      </AlertDialogHeader>

      <EndDateField
        id={fields.lastDay.id}
        name={fields.lastDay.name}
        label="Koliko dugo"
        choice={choice}
        onChange={setChoice}
        errors={fields.lastDay.errors}
      />

      <AlertDialogFooter>
        <AlertDialogCancel asChild>
          <Button variant="outline">Odustani</Button>
        </AlertDialogCancel>
        <Button type="submit" disabled={fetcher.state !== "idle"}>
          {fetcher.state === "idle" ? turnOn.label : "Spremanje…"}
        </Button>
      </AlertDialogFooter>
    </fetcher.Form>
  );
}
