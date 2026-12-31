import { useEffect, useState } from "react";
import { href } from "react-router";

import { ChevronDown } from "lucide-react";
import { Popover } from "radix-ui";
import { z } from "zod";

import { Button } from "#app/components/ui/button";
import { MINUTE_MS, SECOND_MS } from "#app/lib/time";

const OnlineAdmins = z.array(
  z.object({
    name: z.string().nullable(),
    remainingMs: z.int().positive().max(MINUTE_MS),
  }),
);

type OnlineAdmin = { name: string | null; expiresAt: number };

function useOnlineAdmins() {
  const [admins, setAdmins] = useState<OnlineAdmin[]>([]);

  useEffect(() => {
    let nextCheck: ReturnType<typeof setTimeout> | undefined;
    let request: AbortController | undefined;

    async function checkIn() {
      nextCheck = setTimeout(() => void checkIn(), 30 * SECOND_MS);
      request?.abort();
      request = new AbortController();
      const { signal } = request;

      try {
        const response = await fetch(href("/admin/prisutni"), {
          method: "POST",
          signal,
          redirect: "manual",
        });

        if (!response.ok) {
          setAdmins([]);

          return;
        }

        const others = OnlineAdmins.parse(await response.json());

        if (signal.aborted) return;

        // Relative lifetimes keep the browser independent of the server's clock.
        const now = Date.now();

        setAdmins(others.map(({ name, remainingMs }) => ({ name, expiresAt: now + remainingMs })));
      } catch {
        // The last successful check-in expires even when the network is down.
      }
    }

    function stop() {
      clearTimeout(nextCheck);
      request?.abort();
    }

    function syncVisibility() {
      stop();

      if (document.visibilityState === "visible") {
        // Let Strict Mode clean up the first mount before sending a check-in.
        nextCheck = setTimeout(() => void checkIn(), 0);
      } else {
        setAdmins([]);
      }
    }

    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);

    return () => {
      stop();
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  useEffect(() => {
    if (!admins.length) return;

    const nextExpiry = Math.min(...admins.map((admin) => admin.expiresAt));
    const timer = setTimeout(() => {
      const now = Date.now();

      setAdmins((current) => current.filter((admin) => admin.expiresAt > now));
    }, nextExpiry - Date.now());

    return () => clearTimeout(timer);
  }, [admins]);

  return admins;
}

export function AdminPresence() {
  const admins = useOnlineAdmins();

  if (!admins.length) return null;

  return <PresenceMenu admins={admins} />;
}

function PresenceMenu({ admins }: { admins: OnlineAdmin[] }) {
  const [open, setOpen] = useState<"hover" | "pinned" | null>(null);
  const names = new Map<string, number>();

  for (const { name } of admins) {
    const label = name ?? "Bez imena";

    names.set(label, (names.get(label) ?? 0) + 1);
  }

  return (
    <div
      onPointerEnter={(event) => {
        if (!open && event.pointerType === "mouse") setOpen("hover");
      }}
      onPointerLeave={() => {
        if (open === "hover") setOpen(null);
      }}
    >
      <Popover.Root open={open !== null} onOpenChange={(next) => setOpen(next ? "pinned" : null)}>
        <Popover.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            aria-label={`Ostali administratori online: ${admins.length}`}
            className="text-primary hover:text-primary hover:bg-primary/10 data-[state=open]:bg-primary/10 h-11 min-w-11 gap-1.5 px-2 has-[>svg]:px-2"
            onClick={(event) => {
              if (open !== "hover") {
                return;
              }

              event.preventDefault();
              setOpen("pinned");
            }}
          >
            <span aria-hidden="true" className="bg-primary size-2 rounded-full" />
            {admins.length}
            <span className="hidden sm:inline">online</span>
            <ChevronDown aria-hidden="true" className="hidden sm:block" />
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            collisionPadding={12}
            aria-label="Ostali administratori online"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            className="bg-popover text-popover-foreground border-border z-50 max-h-[var(--radix-popover-content-available-height)] max-w-64 overflow-y-auto rounded-xl border p-3 text-sm shadow-lg"
          >
            <p className="text-muted-foreground text-xs">Ostali administratori online</p>
            <ul className="mt-1 space-y-1 wrap-anywhere">
              {Array.from(names, ([name, count]) => (
                <li key={name}>
                  {name}
                  {count > 1 && ` (${count})`}
                </li>
              ))}
            </ul>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
