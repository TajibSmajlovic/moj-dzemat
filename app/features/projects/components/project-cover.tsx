import { useId } from "react";

import { DraftingCompass } from "lucide-react";

import { cn } from "#app/lib/cn";

type ProjectCoverProps = {
  /** The cover or a photo from the news; without one the drawing stands in. */
  src: string | null;
  size?: "card" | "thumbnail";
  /** The first visible photo of the page. */
  priority?: boolean;
  className?: string;
};

const SIZE_CLASS = { card: "aspect-video w-full", thumbnail: "size-16 shrink-0 rounded-xl" };

/** The photo of a project card. Without one a drawing keeps the same shape, so cards line up. */
export function ProjectCover({
  src,
  size = "card",
  priority = false,
  className,
}: ProjectCoverProps) {
  const sizeClass = SIZE_CLASS[size];

  if (!src) return <Drawing className={cn(sizeClass, className)} plain={size === "thumbnail"} />;

  return (
    <img
      src={src}
      alt=""
      width={756}
      height={425}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      className={cn("bg-muted object-cover", sizeClass, className)}
    />
  );
}

function Drawing({ className, plain }: { className: string; plain: boolean }) {
  const patternId = useId();

  return (
    <div
      aria-hidden="true"
      className={cn(
        "from-primary/15 to-secondary/15 text-primary relative flex items-center justify-center overflow-hidden bg-linear-to-br",
        className,
      )}
    >
      {plain ? (
        <DraftingCompass className="h-6 w-6" />
      ) : (
        <>
          <svg className="absolute inset-0 h-full w-full opacity-30">
            <pattern
              id={patternId}
              x="50%"
              y="50%"
              width="72"
              height="72"
              patternUnits="userSpaceOnUse"
              patternTransform="translate(-36 -36)"
            >
              <g fill="none" stroke="currentColor" strokeWidth="1.1">
                <path d="M18 18h36v36H18zM36 10.5 61.5 36 36 61.5 10.5 36z" />
                <circle cx="36" cy="36" r="9" />
                <path d="M36 0v10.5M36 61.5V72M0 36h10.5M61.5 36H72" />
              </g>
            </pattern>
            <rect width="100%" height="100%" fill={`url(#${patternId})`} />
          </svg>
          <span className="bg-card relative flex h-16 w-16 items-center justify-center rounded-full shadow-sm">
            <DraftingCompass className="h-7 w-7" />
          </span>
        </>
      )}
    </div>
  );
}
