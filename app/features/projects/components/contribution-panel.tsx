import type { ReactNode } from "react";

import { ChevronDown, Globe, HandHeart, Landmark, UserRound, type LucideIcon } from "lucide-react";

import { CopyButton } from "#app/components/copy-button";
import { Accordion } from "#app/components/ui/accordion";
import {
  CONTRIBUTION_LABEL,
  type ContributionKind,
  type ContributionMethod,
} from "#app/features/projects/project-contributions";
import { formatBankAccount } from "#app/lib/bank-account";
import { cn } from "#app/lib/cn";
import { telHref } from "#app/lib/phone";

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
        {
          label: method.name ? method.role : "Kontakt osoba",
          copy: "ime kontakt osobe",
          value: method.name ?? method.role,
        },
        {
          label: "Telefon",
          copy: "broj telefona",
          value: method.phone,
          display: (
            <a
              href={telHref(method.phone)}
              className="text-primary -my-3 inline-flex min-h-11 items-center underline-offset-4 hover:underline"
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

/** What a closed row says about its method. */
function hintFor(method: ContributionMethod): string {
  switch (method.kind) {
    case "domestic": {
      return method.bank ?? "Broj računa";
    }
    case "foreign": {
      return "IBAN i SWIFT";
    }
    case "personal": {
      return method.name ?? method.role;
    }
  }
}

/**
   Current ways to contribute. Render only when there is at least one. A
   visitor needs one of them, so several start closed and leave room for
   the rest of the page.
 */
export function ContributionPanel({ methods }: { methods: ContributionMethod[] }) {
  return (
    <section
      aria-labelledby="contributions-heading"
      className="border-border bg-card overflow-hidden rounded-2xl border shadow-sm"
    >
      <h2
        id="contributions-heading"
        className="font-display bg-accent/25 border-border/60 flex items-center gap-2.5 border-b px-5 py-4 text-xl font-semibold sm:px-6"
      >
        <HandHeart className="text-primary h-5 w-5 shrink-0" aria-hidden="true" />
        Kako mogu pomoći?
      </h2>
      {methods.length > 1 ? (
        <Accordion
          items={methods}
          getItemId={({ kind }) => kind}
          className="divide-border gap-0 divide-y"
          itemClassName="group/method"
          triggerClassName="hover:bg-accent/40 flex min-h-16 cursor-pointer items-center gap-3 px-5 py-3 transition-colors focus-visible:ring-inset focus-visible:ring-offset-0 sm:px-6"
          contentClassName="px-5 pb-4 sm:px-6"
          renderTrigger={(method) => (
            <>
              <MethodName method={method} hint={hintFor(method)} />
              <ChevronDown
                className="text-muted-foreground h-5 w-5 shrink-0 transition-transform group-open/method:rotate-180 motion-reduce:transition-none"
                aria-hidden="true"
              />
            </>
          )}
          renderContent={(method) => <MethodDetails method={method} />}
        />
      ) : (
        methods.map((method) => (
          <div key={method.kind} className="px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <MethodName method={method} />
            </div>
            <MethodDetails method={method} />
          </div>
        ))
      )}
    </section>
  );
}

function MethodName({ method, hint }: { method: ContributionMethod; hint?: string }) {
  const Icon = METHOD_ICON[method.kind];

  return (
    <>
      <Icon className="text-primary h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="text-foreground block font-semibold">
          {CONTRIBUTION_LABEL[method.kind]}
        </span>
        {hint ? (
          <span className="text-muted-foreground block text-sm wrap-anywhere">{hint}</span>
        ) : null}
      </span>
    </>
  );
}

/** Lines up with the name, past the icon. */
function MethodDetails({ method }: { method: ContributionMethod }) {
  return (
    <dl className="mt-1 pl-8">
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
  );
}
