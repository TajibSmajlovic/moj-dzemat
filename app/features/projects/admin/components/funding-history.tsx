import type { FundingHistoryEntry } from "#app/features/projects/admin/project-funding.server";
import { formatKm } from "#app/features/projects/project-money";
import { dateToYmd, formatDateTimeLong, formatYmdLong } from "#app/lib/date";

/** Newest first. Each entry is compared with the one it replaced. */
export function FundingHistory({ entries }: { entries: FundingHistoryEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-muted-foreground text-sm">Još nema unesenih iznosa.</p>;
  }

  return (
    <ol className="divide-border divide-y" aria-label="Historija iznosa i ciljeva">
      {entries.map((entry, index) => {
        const previous = entries[index + 1];

        return (
          <li key={entry.id} className="space-y-1 py-3 text-sm first:pt-0 last:pb-0">
            <Change label="Prikupljeno" from={previous?.raised} to={entry.raised} />
            <Change label="Cilj" from={previous?.goal} to={entry.goal} />
            <p className="text-muted-foreground text-xs">
              {entry.asOf ? `Stanje na dan ${formatYmdLong(dateToYmd(entry.asOf))} ` : null}
              Unos: {entry.editor?.name ?? entry.editor?.email ?? "obrisan korisnik"},{" "}
              {formatDateTimeLong(entry.createdAt)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

function Change({
  label,
  from = null,
  to,
}: {
  label: string;
  from: number | null | undefined;
  to: number | null;
}) {
  if (from === to) return null;

  return (
    <p className="tabular-nums">
      {label}: <span className="text-muted-foreground">{amountOrNone(from)} →</span>{" "}
      <strong className="font-semibold">{amountOrNone(to)}</strong>
    </p>
  );
}

function amountOrNone(amount: number | null | undefined): string {
  return amount === null || amount === undefined ? "bez iznosa" : formatKm(amount);
}
