import { useEffect, useRef, useState } from "react";

import { Check, Copy } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { copyText } from "#app/platform/clipboard";

type CopyState = "idle" | "copied" | "failed";

const RESET_AFTER_MS = 2000;

type CopyButtonProps = {
  value: string;
  /** What is copied, as it reads after "Kopiraj", e.g. "broj računa". */
  what: string;
  /** Leaves the text out on wide screens too, for rows with many buttons. */
  iconOnly?: boolean;
};

/** Copies one value and says so, on the button and to screen readers. */
export function CopyButton({ value, what, iconOnly = false }: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("idle");
  const resetTimerRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    },
    [],
  );

  function copy() {
    void copyText(value)
      .then(() => {
        setState("copied");
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        resetTimerRef.current = setTimeout(() => setState("idle"), RESET_AFTER_MS);
      })
      .catch(() => setState("failed"));
  }

  const buttonLabel = {
    idle: `Kopiraj ${what}`,
    copied: "Kopirano",
    failed: "Pokušaj ponovo",
  }[state];

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 min-w-11 shrink-0 gap-2 self-start"
        aria-label={buttonLabel}
        title={buttonLabel}
        onClick={copy}
      >
        {state === "copied" ? (
          <Check className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4" aria-hidden="true" />
        )}
        {iconOnly ? null : <span className="hidden xl:inline">{buttonLabel}</span>}
      </Button>
      <span className="sr-only" aria-live="polite">
        {{ idle: "", copied: "Kopirano.", failed: "Kopiranje nije uspjelo." }[state]}
      </span>
    </>
  );
}
