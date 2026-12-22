import type { ReactNode } from "react";

import { Globe, HandHeart, Landmark, UserRound, type LucideIcon } from "lucide-react";

import { CopyButton } from "#app/components/copy-button";
import {
  CONTRIBUTION_LABEL,
  type ContributionKind,
  type ContributionMethod,
} from "#app/features/projects/project-contributions";
import { formatBankAccount } from "#app/lib/bank-account";
import { cn } from "#app/lib/cn";

const METHOD_ICON: Record<ContributionKind, LucideIcon> = {
  domestic: Landmark,
  foreign: Globe,
  personal: UserRound,
};

type PanelRow = {
  label: string;
  value: string | null;
  /** The label as it reads after "Kopiraj". */
  copy: string;
  /** Shown in place of the copied value. */
  display?: ReactNode;
  mono?: boolean;
};

function rowsFor(method: ContributionMethod): PanelRow[] {
  switch (method.kind) {
    case "domestic": {
      return [
        { label: "Primalac", copy: "primaoca", value: method.recipient },
        {
          label: "Broj računa",
          copy: "broj računa",
          value: method.account,
          display: formatBankAccount(method.account),
          mono: true,
        },
        { label: "Banka", copy: "naziv banke", value: method.bank },
        { label: "Svrha uplate", copy: "svrhu uplate", value: method.purpose },
      ];
    }
    case "foreign": {
      return [
        { label: "Primalac", copy: "primaoca", value: method.recipient },
        { label: "Adresa primaoca", copy: "adresu primaoca", value: method.recipientAddress },
        {
          label: "IBAN",
          copy: "IBAN",
          value: method.iban,
          display: formatBankAccount(method.iban),
          mono: true,
        },
        { label: "SWIFT / BIC", copy: "SWIFT/BIC", value: method.swift, mono: true },
        { label: "Banka", copy: "naziv banke", value: method.bank },
        { label: "Adresa banke", copy: "adresu banke", value: method.bankAddress },
        { label: "Svrha uplate", copy: "svrhu uplate", value: method.purpose },
      ];
    }
    case "personal": {
      return [
        { label: "Kontakt osoba", copy: "ime kontakt osobe", value: method.contact },
        {
          label: "Telefon",
          copy: "broj telefona",
          value: method.phone,
          display: (
            <a
              href={`tel:${method.phone.replaceAll(/[^\d+]/g, "")}`}
              className="text-primary inline-flex min-h-11 items-center underline-offset-4 hover:underline"
            >
              {method.phone}
            </a>
          ),
        },
        { label: "Uputa", copy: "uputu", value: method.instructions },
      ];
    }
  }
}

/** Current ways to contribute. Render only when there is at least one. */
export function ContributionPanel({ methods }: { methods: ContributionMethod[] }) {
  return (
    <section
      id="kako-mogu-pomoci"
      aria-labelledby="contributions-heading"
      className="border-border bg-card scroll-mt-32 overflow-hidden rounded-2xl border shadow-sm"
    >
      <h2
        id="contributions-heading"
        className="font-display bg-accent/25 border-border/60 flex items-center gap-2.5 border-b px-5 py-4 text-xl font-semibold sm:px-6"
      >
        <HandHeart className="text-primary h-5 w-5 shrink-0" aria-hidden="true" />
        Kako mogu pomoći?
      </h2>
      <div className="divide-border divide-y">
        {methods.map((method) => (
          <Method key={method.kind} method={method} />
        ))}
      </div>
    </section>
  );
}

function Method({ method }: { method: ContributionMethod }) {
  const Icon = METHOD_ICON[method.kind];

  return (
    <div className="px-5 py-4 sm:px-6">
      <h3 className="text-foreground flex items-center gap-2 text-base font-semibold">
        <Icon className="text-primary h-4 w-4" aria-hidden="true" />
        {CONTRIBUTION_LABEL[method.kind]}
      </h3>
      <dl className="mt-1">
        {rowsFor(method).map(({ label, value, copy, display, mono }) =>
          value ? (
            <div
              key={label}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-1.5"
            >
              <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
              <dd
                className={cn(
                  "text-foreground col-start-1 min-w-0 text-sm font-medium wrap-anywhere whitespace-pre-line",
                  mono && "font-mono tracking-wide tabular-nums",
                )}
              >
                {display ?? value}
              </dd>
              <dd className="col-start-2 row-span-2 row-start-1">
                <CopyButton value={value} what={copy} iconOnly />
              </dd>
            </div>
          ) : null,
        )}
      </dl>
    </div>
  );
}
