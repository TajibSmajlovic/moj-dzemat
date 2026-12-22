import { cn } from "#app/lib/cn";

/** Text from the rich editor, with headings that fit below a page title. */
export function RichText({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(
        "prose prose-stone prose-headings:text-foreground prose-h2:mt-6 prose-h2:mb-2 prose-h2:text-lg prose-h3:mt-5 prose-h3:mb-2 prose-h3:text-base prose-a:text-primary prose-strong:text-foreground dark:prose-invert dark:prose-a:text-primary text-foreground/90 prose-a:underline-offset-4 max-w-prose min-w-0 leading-[1.8] wrap-anywhere",
        className,
      )}
      // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- sanitized on write
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
