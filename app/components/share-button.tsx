import { useState, type ComponentProps, type ReactNode } from "react";

import { Check, Copy, MessageCircle, Phone, Share2 } from "lucide-react";
import { Popover } from "radix-ui";

import { FacebookIcon } from "#app/components/icons/facebook-icon";
import { Button } from "#app/components/ui/button";
import { cn } from "#app/lib/cn";
import {
  pageUrl,
  shareOnFacebook,
  shareWithSystemMenu,
  viberShareHref,
  whatsAppShareHref,
} from "#app/lib/share";
import { copyText } from "#app/platform/clipboard";

type ShareButtonProps = {
  /** Page to share; the current one when left out. */
  path?: string;
  label?: string;
} & Pick<ComponentProps<typeof Button>, "variant" | "size" | "className">;

/** One button for every way to share: the phone's own menu, or a short list on a computer. */
export function ShareButton({
  path,
  label = "Podijeli",
  variant = "outline",
  size = "sm",
  className,
}: ShareButtonProps) {
  const [open, setOpen] = useState(false);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setOpen(false);

      return;
    }

    void shareWithSystemMenu(pageUrl(path)).then((shared) => {
      if (!shared) setOpen(true);
    });
  };

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <Button variant={variant} size={size} type="button" className={cn("gap-2", className)}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          {label}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          aria-label="Podijeli stranicu"
          className="bg-popover text-popover-foreground border-border z-50 w-60 rounded-xl border p-1.5 shadow-lg focus:outline-none"
        >
          <ShareOptions path={path} onDone={() => setOpen(false)} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

const OPTION_CLASS =
  "hover:bg-accent focus-visible:bg-accent focus-visible:ring-ring flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium focus:outline-none focus-visible:ring-2";

function ShareOptions({ path, onDone }: { path?: string; onDone: VoidFunction }) {
  const url = pageUrl(path);

  return (
    <ul>
      <li>
        <button
          type="button"
          className={OPTION_CLASS}
          onClick={() => {
            shareOnFacebook(path);
            onDone();
          }}
        >
          <FacebookIcon className="h-4 w-4" />
          Facebook
        </button>
      </li>
      <ShareLink
        href={whatsAppShareHref(url)}
        icon={<MessageCircle className="h-4 w-4" aria-hidden="true" />}
        onDone={onDone}
      >
        WhatsApp
      </ShareLink>
      <ShareLink
        href={viberShareHref(url)}
        icon={<Phone className="h-4 w-4" aria-hidden="true" />}
        onDone={onDone}
      >
        Viber
      </ShareLink>
      <li>
        <CopyLink url={url} />
      </li>
    </ul>
  );
}

function ShareLink({
  href,
  icon,
  onDone,
  children,
}: {
  href: string;
  icon: ReactNode;
  onDone: VoidFunction;
  children: ReactNode;
}) {
  return (
    <li>
      <a
        href={href}
        target={href.startsWith("https:") ? "_blank" : undefined}
        rel="noopener noreferrer"
        className={OPTION_CLASS}
        onClick={onDone}
      >
        {icon}
        {children}
      </a>
    </li>
  );
}

function CopyLink({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const Icon = state === "copied" ? Check : Copy;

  return (
    <button
      type="button"
      className={OPTION_CLASS}
      onClick={() => {
        copyText(url)
          .then(() => setState("copied"))
          .catch(() => setState("failed"));
      }}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      <span aria-live="polite">
        {
          {
            idle: "Kopiraj link",
            copied: "Link je kopiran",
            failed: "Kopiranje nije uspjelo",
          }[state]
        }
      </span>
    </button>
  );
}
