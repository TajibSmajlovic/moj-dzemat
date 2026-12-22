import { CalendarPlus, ChevronDown } from "lucide-react";

import type { CalendarLinks } from "#app/lib/calendar-entry";

type CalendarMenuProps = {
  /** Names the event for screen readers when a page has several menus. */
  eventName: string;
  links: CalendarLinks;
};

const LINK_CLASS_NAME =
  "text-primary hover:bg-primary/5 focus-visible:ring-ring flex min-h-11 items-center rounded-md px-3 text-sm font-medium focus:outline-none focus-visible:ring-2";

/** A native disclosure, so saving an event works before JavaScript loads. */
export function CalendarMenu({ eventName, links }: CalendarMenuProps) {
  return (
    <details className="group/calendar -mb-2">
      <summary className="text-primary focus-visible:ring-ring inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
        <CalendarPlus className="h-4 w-4" aria-hidden="true" />
        Dodaj u kalendar
        <span className="sr-only">: {eventName}</span>
        <ChevronDown
          className="h-4 w-4 transition-transform group-open/calendar:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </summary>
      <ul className="border-border/60 mb-2 max-w-xs divide-y rounded-lg border">
        <li>
          <a href={links.google} target="_blank" rel="noreferrer" className={LINK_CLASS_NAME}>
            Google kalendar
          </a>
        </li>
        <li>
          <a href={links.file} className={LINK_CLASS_NAME}>
            iPhone i drugi kalendari
          </a>
        </li>
      </ul>
    </details>
  );
}
