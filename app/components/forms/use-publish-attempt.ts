import { useRef } from "react";

import type { Intent } from "@conform-to/react";

/**
   Whether an editor has tried to publish a form. It stays true while they type,
   so what a refused publication lacked stays visible until it is filled in.
 */
export function usePublishAttempt() {
  const attemptedRef = useRef(false);

  return (intent: Intent | null, formData: FormData): boolean => {
    // Only a pressed button submits without an intent.
    if (!intent) attemptedRef.current = formData.get("publish") === "on";

    return attemptedRef.current;
  };
}
