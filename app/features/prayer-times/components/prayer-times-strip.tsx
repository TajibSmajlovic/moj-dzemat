import { useId } from "react";

import type { ShownPrayer } from "#app/features/prayer-times/prayer-times";

export function PrayerTimesStrip({ prayers }: { prayers: ShownPrayer[] }) {
  const nameId = useId();

  if (prayers.length === 0) return null;

  return (
    <section
      aria-labelledby={nameId}
      className="bg-primary/10 border-primary/20 text-foreground border-b text-sm"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 px-4 py-2 sm:justify-start">
        <p id={nameId} className="text-muted-foreground">
          Namazi u džamiji
        </p>
        <ul className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 sm:gap-x-6">
          {prayers.map(({ name, when }) => (
            <li key={name} className="whitespace-nowrap">
              {name} <strong className="text-primary font-semibold tabular-nums">{when}</strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
