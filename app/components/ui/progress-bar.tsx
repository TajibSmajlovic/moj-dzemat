import { cn } from "#app/lib/cn";

/** The value is always written beside the bar, so the bar itself is decoration. */
export function ProgressBar({ percent, className }: { percent: number; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("bg-muted ring-border/60 h-3 overflow-hidden rounded-full ring-1", className)}
    >
      <div className="bg-primary h-full rounded-full" style={{ width: `${percent}%` }} />
    </div>
  );
}
