import { LOGO_SHAPES } from "#app/components/icons/logo-shapes";
import { cn } from "#app/lib/cn";

/**
   Decorative: the name of the app or page always stands next to it.
   The feet of the dome touch the bottom edge, so text can share their line.
 */
export function SiteLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="47 57 418 359"
      width={51}
      height={44}
      aria-hidden="true"
      className={cn("h-9 w-auto shrink-0 sm:h-10", className)}
    >
      <g fill="var(--logo-gold)">
        <path d={LOGO_SHAPES.dome} />
        <path d={LOGO_SHAPES.crescent} />
      </g>
      <g fill="var(--logo-ribbon)">
        <path d={LOGO_SHAPES.frontRibbon} />
        <path d={LOGO_SHAPES.backRibbonFoot} />
        <path d={LOGO_SHAPES.backRibbonEnd} />
      </g>
    </svg>
  );
}
