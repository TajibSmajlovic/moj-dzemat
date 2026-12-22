import { useSyncExternalStore } from "react";

/** How much of the page the on-screen keyboard covers. Phones do not tell CSS about it. */
export function useKeyboardHeight() {
  return useSyncExternalStore(subscribe, keyboardHeight, () => 0);
}

function subscribe(onChange: VoidFunction) {
  const viewport = window.visualViewport;

  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);

  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

function keyboardHeight() {
  const viewport = window.visualViewport;

  // Zooming in shrinks the visible part as well.
  if (!viewport || viewport.scale > 1) return 0;

  return Math.max(0, Math.round(window.innerHeight - viewport.offsetTop - viewport.height));
}
