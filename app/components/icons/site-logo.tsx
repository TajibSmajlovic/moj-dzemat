import { BRAND_LOGO_URL } from "#app/lib/brand-assets";
import { cn } from "#app/lib/cn";

/** Decorative: the name of the app or page always stands next to it. */
export function SiteLogo({ className }: { className?: string }) {
  return (
    <img
      src={BRAND_LOGO_URL}
      alt=""
      width={40}
      height={40}
      className={cn("h-9 w-auto shrink-0 sm:h-10", className)}
    />
  );
}
