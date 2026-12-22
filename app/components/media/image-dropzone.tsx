import type { ReactNode } from "react";

import { ImagePlus } from "lucide-react";

import { cn } from "#app/lib/cn";

type ImageDropzoneProps = {
  /** The file input this opens. Render it as the previous sibling with the class `peer`. */
  htmlFor: string;
  title: string;
  children?: ReactNode;
  className?: string;
  highlighted?: boolean;
};

/** The dashed area that opens the file picker. The container handles dropped files. */
export function ImageDropzone({
  htmlFor,
  title,
  children,
  className,
  highlighted = false,
}: ImageDropzoneProps) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        "border-primary/40 bg-primary/5 hover:bg-primary/10 peer-focus-visible:ring-ring/50 peer-focus-visible:border-ring flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors peer-focus-visible:ring-[3px] peer-disabled:cursor-not-allowed peer-disabled:opacity-60",
        highlighted && "border-primary bg-primary/15",
        className,
      )}
    >
      <ImagePlus className="text-primary h-8 w-8" aria-hidden="true" />
      <span className="text-foreground text-base font-semibold">{title}</span>
      {children ? <span className="text-muted-foreground max-w-sm text-sm">{children}</span> : null}
    </label>
  );
}

/** Why some files were not added, announced as it changes. */
export function ImageRefusals({ refusals }: { refusals: string[] }) {
  return (
    <div aria-live="polite">
      {refusals.length > 0 ? (
        <ul className="text-destructive space-y-1 text-xs">
          {refusals.map((refusal) => (
            <li key={refusal}>{refusal}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
