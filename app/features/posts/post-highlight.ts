import { formatDateShort } from "#app/lib/date";
import { hasEnded } from "#app/lib/end-date";

/** The two ways an editor gives a post prominence. Each has its own last day. */
export const HIGHLIGHT_KINDS = ["featured", "pinned"] as const;
export type HighlightKind = (typeof HIGHLIGHT_KINDS)[number];

export const HIGHLIGHT_LABEL: Record<HighlightKind, string> = {
  featured: "Istaknuto",
  pinned: "Na vrhu",
};

/** A highlight running today; `lastDay: null` has no limit. */
export type Highlight = { lastDay: Date | null };

type StoredHighlights = {
  featured: boolean;
  featuredUntil: Date | null;
  pinned: boolean;
  pinnedUntil: Date | null;
};

/** `null` when the highlight is off or its last day has passed. */
export function runningHighlight(on: boolean, lastDay: Date | null): Highlight | null {
  return on && !hasEnded(lastDay) ? { lastDay } : null;
}

/** Replaces the stored columns with what is running, for the admin list and form. */
export function withRunningHighlights<T extends StoredHighlights>(post: T) {
  const { featured, featuredUntil, pinned, pinnedUntil, ...rest } = post;

  return {
    ...rest,
    featured: runningHighlight(featured, featuredUntil),
    pinned: runningHighlight(pinned, pinnedUntil),
  };
}

export function highlightPeriod({ lastDay }: Highlight): string {
  return lastDay ? `do ${formatDateShort(lastDay)}` : "bez roka";
}
