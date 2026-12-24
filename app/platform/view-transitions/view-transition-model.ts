/** `view-transition-class` that React assigns to public section snapshots. */
export const PUBLIC_SECTION_TRANSITION_CLASS = "public-section";

/**
   Names what lies on a photo that moves with `MovingPhoto`, which is drawn above
   the page and would cover it. Safari skips the animation of a name that leaves
   in one transition and enters in the next, so each side has its own.
 */
export function photoOverlayName(side: "outgoing" | "incoming" | null): string | undefined {
  return side ? `photo-overlay-${side}` : undefined;
}

export function hasNavigationStateFlag(state: unknown, key: string): boolean {
  return isRecord(state) && state[key] === true;
}

export function isPublicPathname(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/objave" ||
    pathname.startsWith("/objave/") ||
    pathname.startsWith("/dolazim/") ||
    pathname === "/projekti" ||
    pathname.startsWith("/projekti/") ||
    pathname === "/kontakt" ||
    pathname === "/obavijesti" ||
    pathname === "/vodic" ||
    pathname.startsWith("/vodic/") ||
    pathname === "/pitanja-i-odgovori" ||
    pathname.startsWith("/pitanja-i-odgovori/")
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
