import { useState } from "react";
import { Link } from "react-router";

import { Banknote } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { Button } from "#app/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "#app/components/ui/table";
import type { FundingHistoryEntry } from "#app/features/projects/admin/project-funding.server";
import { ProgressBar } from "#app/features/projects/components/funding-summary";
import { formatKm, formatKmDifference, goalProgress } from "#app/features/projects/project-money";
import { dateToYmd, formatDateShort, formatDateTimeLong, formatYmdLong } from "#app/lib/date";

const SHORT_HISTORY = 3;

type Props = {
  /** Newest first. */
  history: FundingHistoryEntry[];
  newAmountHref: string;
};

/** The current amount with the changes that led to it. */
export function FundingOverview({ history, newAmountHref }: Props) {
  const [current] = history;

  return (
    <AdminPanel>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 p-4 sm:p-6">
        <CurrentAmount entry={current} />
        <Button asChild className="min-h-11">
          <Link to={newAmountHref} preventScrollReset>
            <Banknote className="h-4 w-4" aria-hidden="true" />
            Novi iznos
          </Link>
        </Button>
      </div>
      {history.length > 0 ? <History entries={history} /> : null}
    </AdminPanel>
  );
}

function CurrentAmount({ entry }: { entry: FundingHistoryEntry | undefined }) {
  const { raised = null, asOf = null, goal = null } = entry ?? {};
  const progress = raised !== null && goal ? goalProgress(raised, goal) : null;

  return (
    <div className="min-w-0 flex-1 basis-60">
      <p className="text-muted-foreground text-sm">
        Prikupljeno{asOf ? `, na dan ${formatYmdLong(dateToYmd(asOf))}` : null}
      </p>
      <p className="font-display mt-1 text-3xl font-semibold">
        {raised === null ? "Još nema iznosa" : formatKm(raised)}
      </p>
      {goal ? (
        <div className="mt-3 max-w-md">
          {progress ? <ProgressBar percent={progress.barPercent} className="h-2" /> : null}
          <p className="text-muted-foreground mt-1.5 text-sm">
            {progress ? `${progress.label} od cilja ` : "Cilj: "}
            {formatKm(goal)}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function History({ entries }: { entries: FundingHistoryEntry[] }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? entries : entries.slice(0, SHORT_HISTORY);

  return (
    <div className="border-border border-t">
      <Table aria-label="Historija iznosa i ciljeva" className="tabular-nums">
        <TableHeader>
          <TableRow className="bg-muted/40">
            <TableHead className="pl-4 sm:pl-6">Na dan</TableHead>
            <TableHead>Iznos</TableHead>
            <TableHead>Promjena</TableHead>
            <TableHead className="hidden pr-6 sm:table-cell">Unos</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map((entry, index) => (
            <TableRow key={entry.id}>
              <TableCell className="py-3 pl-4 sm:pl-6">
                {entry.asOf ? formatDateShort(entry.asOf) : "—"}
              </TableCell>
              <TableCell className="py-3 font-medium">
                {entry.raised === null ? "Bez iznosa" : formatKm(entry.raised)}
              </TableCell>
              <TableCell className="py-3 whitespace-normal">
                {changeText(entry, entries[index + 1])}
                <EntryAuthor
                  entry={entry}
                  className="text-muted-foreground mt-1 text-xs sm:hidden"
                />
              </TableCell>
              <TableCell className="hidden py-3 pr-6 whitespace-normal sm:table-cell">
                <EntryAuthor entry={entry} className="text-muted-foreground" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="border-border flex flex-wrap items-center justify-between gap-x-4 border-t px-4 py-2 sm:px-6">
        <p className="text-muted-foreground py-2 text-xs">Historiju vide samo urednici.</p>
        {entries.length > SHORT_HISTORY ? (
          <Button
            type="button"
            variant="ghost"
            className="text-primary min-h-11"
            aria-expanded={showAll}
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? "Prikaži manje" : `Prikaži sve (${entries.length})`}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function EntryAuthor({ entry, className }: { entry: FundingHistoryEntry; className: string }) {
  return (
    <p className={className}>
      {entry.editor?.name ?? entry.editor?.email ?? "Obrisan korisnik"}
      <span className="block text-xs">{formatDateTimeLong(entry.createdAt)}</span>
    </p>
  );
}

type Amounts = Pick<FundingHistoryEntry, "raised" | "goal">;

/** What this entry changed compared with the one it replaced. */
function changeText(entry: Amounts, previous: Amounts | undefined): string {
  const { raised, goal } = previous ?? { raised: null, goal: null };
  const changes = [
    entry.raised === raised ? null : amountChange(entry.raised, raised),
    entry.goal === goal ? null : goalChange(entry.goal),
  ].filter((change) => change !== null);

  return changes.length > 0 ? changes.join(" · ") : "Novi datum";
}

function amountChange(raised: number | null, previous: number | null): string {
  if (raised === null) return "Iznos uklonjen";

  return previous === null ? "Prvi iznos" : formatKmDifference(raised - previous);
}

function goalChange(goal: number | null): string {
  return goal === null ? "Bez cilja" : `Cilj ${formatKm(goal)}`;
}
