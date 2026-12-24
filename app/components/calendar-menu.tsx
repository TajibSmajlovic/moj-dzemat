import { useId } from "react";

import { CalendarPlus, ChevronDown } from "lucide-react";

import { Button } from "#app/components/ui/button";
import type { CalendarLinks } from "#app/lib/calendar-entry";
import { cn } from "#app/lib/cn";

type CalendarMenuProps = {
  /** Names the event for screen readers when a page has several menus. */
  eventName: string;
  links: CalendarLinks;
  /**
     "link" stands among other text actions, "outline" beside other buttons, and
     "compact" beside each of several dates, where a phone has room for the icon only.
   */
  variant: "link" | "outline" | "compact";
};

const LINK_CLASS_NAME =
  "hover:bg-accent focus-visible:ring-ring flex min-h-11 items-center rounded-lg px-3 text-sm font-medium focus:outline-none focus-visible:ring-2";

/**
   Opens over the page, so what stands beside it stays in place. The browser
   opens and closes the popover, so saving an event works before JavaScript
   loads. A browser that cannot place it beside its button centers it.

   Safari forgets Tailwind's default border style and shadow when the menu moves
   above its button, so both are written out.
 */
export function CalendarMenu({ eventName, links, variant }: CalendarMenuProps) {
  const menuId = useId();
  const compact = variant === "compact";

  return (
    <>
      <Button
        type="button"
        variant={compact ? "outline" : variant}
        popoverTarget={menuId}
        className={cn(
          "min-h-11",
          variant === "link" && "px-0 has-[>svg]:px-0",
          compact && "max-sm:size-11",
        )}
      >
        <CalendarPlus aria-hidden="true" />
        <span className={cn(compact && "max-sm:sr-only")}>
          U kalendar<span className="sr-only">: {eventName}</span>
        </span>
        <ChevronDown className={cn(compact && "max-sm:hidden")} aria-hidden="true" />
      </Button>
      <ul
        id={menuId}
        popover="auto"
        className="bg-popover text-popover-foreground border-border m-auto w-60 max-w-[calc(100vw-1.5rem)] rounded-xl border border-solid p-1.5 [box-shadow:0_10px_15px_-3px_rgb(0_0_0/0.15)] supports-[position-area:bottom]:mx-3 supports-[position-area:bottom]:my-1.5 supports-[position-area:bottom]:[position-area:bottom] supports-[position-area:bottom]:[position-try-fallbacks:flip-block]"
      >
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
    </>
  );
}
