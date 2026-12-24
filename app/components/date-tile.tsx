import { PencilLine } from "lucide-react";

import { cn } from "#app/lib/cn";
import { formatYmdLong, getYmdBadgeParts } from "#app/lib/date";

const TILE = "flex w-16 shrink-0 flex-col items-center rounded-lg px-2 py-2 text-center";

/** A calendar day as a leaf of a calendar, for lists that people scan by date. */
export function DateTile({ day, past = false }: { day: string; past?: boolean }) {
  const parts = getYmdBadgeParts(day);

  if (!parts) return null;

  return (
    <time
      dateTime={day}
      aria-label={formatYmdLong(day)}
      className={cn(TILE, past ? "bg-muted text-muted-foreground" : "bg-primary/10")}
    >
      <span
        className={cn(
          "text-[0.65rem] font-semibold tracking-[0.12em] uppercase",
          !past && "text-gold-foreground",
        )}
      >
        {parts.month}
      </span>
      <span className={cn("text-2xl leading-none font-bold tabular-nums", !past && "text-primary")}>
        {parts.day}
      </span>
      <span className="text-muted-foreground mt-0.5 text-[0.65rem] font-medium uppercase">
        {parts.weekday}
      </span>
    </time>
  );
}

/** Keeps the place of a day nobody has entered yet. */
export function UndatedTile() {
  return (
    <span
      aria-hidden="true"
      className={cn(TILE, "bg-muted text-muted-foreground min-h-16 justify-center")}
    >
      <PencilLine className="size-5" />
    </span>
  );
}
