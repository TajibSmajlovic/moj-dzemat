import { Link } from "react-router";

import {
  BellRing,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  Pencil,
  RefreshCw,
} from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { DeleteRecordButton } from "#app/components/admin/delete-record-button";
import { IconActionButton } from "#app/components/admin/icon-action-button";
import { EmptyState } from "#app/components/empty-state";
import { Badge } from "#app/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "#app/components/ui/table";
import { ImportantDateIntents } from "#app/features/important-dates/admin/important-date-intents";
import type { ReminderTiming } from "#app/features/important-dates/important-date-schema";
import { cn } from "#app/lib/cn";
import {
  dateToYmd,
  formatDateTimeLong,
  formatYmdDayMonth,
  formatYmdLong,
  getTodayYmd,
  ymdWithYear,
} from "#app/lib/date";

export type ImportantDateRow = {
  id: string;
  title: string;
  date: Date;
  description: string | null;
  recursYearly: boolean;
  reminder: ReminderTiming;
  reminderMessage: string | null;
  /** The next scheduled send; `null` without a reminder or once no occurrence is left. */
  nextReminderAt: Date | null;
  createdAt: Date;
};

type Props = {
  importantDates: ImportantDateRow[];
  deletingId: string | null;
  getEditHref: (id: string) => string;
};

export function ImportantDateList({ importantDates, deletingId, getEditHref }: Props) {
  if (importantDates.length === 0) {
    return (
      <EmptyState
        icon={CalendarDays}
        heading="Još nema važnih datuma"
        description="Kliknite 'Novi datum' za početak."
      />
    );
  }

  // Compare calendar days as strings (YYYY-MM-DD sorts lexicographically),
  // so "past" matches the same UTC-midnight boundary used on the server.
  const todayYmd = getTodayYmd();

  return (
    <AdminPanel className="@container overflow-visible rounded-none border-0 bg-transparent shadow-none">
      <div className="@admin-table:hidden grid gap-3 @2xl:grid-cols-2">
        {importantDates.map((importantDate) => (
          <ImportantDateMobileCard
            key={importantDate.id}
            importantDate={importantDate}
            status={getImportantDateStatus(importantDate, todayYmd)}
            todayYmd={todayYmd}
            deleting={deletingId === importantDate.id}
            getEditHref={getEditHref}
          />
        ))}
      </div>

      <div className="bg-card @admin-table:block hidden overflow-hidden rounded-2xl border shadow-sm">
        <Table className="table-fixed">
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-42">Datum</TableHead>
              <TableHead>Naslov</TableHead>
              <TableHead>Opis</TableHead>
              <TableHead className="w-34">Ponavljanje</TableHead>
              <TableHead className="w-42">Status</TableHead>
              <TableHead className="w-24 text-right">Akcije</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {importantDates.map((importantDate) => {
              const ymd = dateToYmd(importantDate.date);
              const status = getImportantDateStatus(importantDate, todayYmd);

              return (
                // Room for two lines in every row, so a longer text keeps the rows even.
                <TableRow
                  key={importantDate.id}
                  className={cn("h-15", deletingId === importantDate.id && "opacity-50")}
                >
                  <TableCell>
                    <time dateTime={ymd} className="text-foreground text-sm font-medium">
                      {formatImportantDate(importantDate, todayYmd)}
                    </time>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <Link
                      to={getEditHref(importantDate.id)}
                      className="hover:text-primary line-clamp-2 text-left font-medium transition-colors"
                    >
                      {importantDate.title}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm whitespace-normal">
                    {importantDate.description ? (
                      <span className="line-clamp-2">{importantDate.description}</span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {importantDate.recursYearly ? <YearlyBadge /> : "Jednom"}
                  </TableCell>
                  <TableCell>
                    <ImportantDateStatusBadge status={status} />
                    {importantDate.nextReminderAt ? (
                      <p className="text-muted-foreground mt-1 flex items-center gap-1 text-xs">
                        <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="sr-only">Podsjetnik </span>
                        {formatDateTimeLong(importantDate.nextReminderAt)}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <ImportantDateActions importantDate={importantDate} getEditHref={getEditHref} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </AdminPanel>
  );
}

function ImportantDateMobileCard({
  importantDate,
  status,
  todayYmd,
  deleting,
  getEditHref,
}: {
  importantDate: ImportantDateRow;
  status: ImportantDateStatus;
  todayYmd: string;
  deleting: boolean;
  getEditHref: (id: string) => string;
}) {
  const ymd = dateToYmd(importantDate.date);

  return (
    <article
      className={cn(
        "border-border/70 bg-card flex min-w-0 flex-col rounded-xl border p-4 shadow-sm",
        deleting && "opacity-50",
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="bg-primary/10 text-primary inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap">
          <time dateTime={ymd}>{formatImportantDate(importantDate, todayYmd)}</time>
        </span>
        {importantDate.recursYearly ? <YearlyBadge /> : null}
        {status === "upcoming" ? null : <ImportantDateStatusBadge status={status} />}
        <ReminderBadge nextReminderAt={importantDate.nextReminderAt} />
      </div>

      <Link
        to={getEditHref(importantDate.id)}
        className="font-display hover:text-primary mt-3 line-clamp-3 block min-w-0 text-left text-lg leading-tight font-semibold text-pretty transition-colors"
      >
        {importantDate.title}
      </Link>

      {importantDate.description ? (
        <p className="text-muted-foreground mt-2 line-clamp-2 text-sm">
          {importantDate.description}
        </p>
      ) : null}

      <div className="mt-auto pt-4">
        <div className="border-border/60 border-t pt-3">
          <ImportantDateActions importantDate={importantDate} getEditHref={getEditHref} mobile />
        </div>
      </div>
    </article>
  );
}

function YearlyBadge() {
  return (
    <Badge className="bg-secondary/10 text-gold-foreground">
      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
      Svake godine
    </Badge>
  );
}

type ImportantDateStatus = "upcoming" | "past" | "past-this-year";

const STATUS_LABEL: Record<ImportantDateStatus, string> = {
  upcoming: "Slijedi",
  past: "Prošlo",
  "past-this-year": "Prošlo ove godine",
};

function ImportantDateStatusBadge({ status }: { status: ImportantDateStatus }) {
  const Icon = status === "upcoming" ? CalendarClock : CalendarOff;

  return (
    <Badge
      className={
        status === "upcoming" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
      }
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {STATUS_LABEL[status]}
    </Badge>
  );
}

function getImportantDateStatus(
  importantDate: ImportantDateRow,
  todayYmd: string,
): ImportantDateStatus {
  const sourceYmd = dateToYmd(importantDate.date);

  if (!importantDate.recursYearly) return sourceYmd < todayYmd ? "past" : "upcoming";

  const sourceYear = Number(sourceYmd.slice(0, 4));
  const currentYear = Number(todayYmd.slice(0, 4));

  if (sourceYear > currentYear) return "upcoming";

  const occurrenceYmd = ymdWithYear(sourceYmd, currentYear);

  return occurrenceYmd && occurrenceYmd < todayYmd ? "past-this-year" : "upcoming";
}

function formatImportantDate(importantDate: ImportantDateRow, todayYmd: string) {
  const ymd = dateToYmd(importantDate.date);

  if (!importantDate.recursYearly) return formatYmdLong(ymd);

  const dayMonth = formatYmdDayMonth(ymd);
  const sourceYear = Number(ymd.slice(0, 4));
  const currentYear = Number(todayYmd.slice(0, 4));

  return sourceYear > currentYear ? `${dayMonth}, od ${sourceYear}.` : dayMonth;
}

type ActionProps = {
  importantDate: ImportantDateRow;
  getEditHref: (id: string) => string;
  mobile?: boolean;
};

function ImportantDateActions({ importantDate, getEditHref, mobile = false }: ActionProps) {
  const actionClassName = mobile ? "size-10 rounded-full" : undefined;

  return (
    <div
      className={
        mobile
          ? "grid w-full grid-cols-2 place-items-center gap-2"
          : "flex items-center justify-end gap-1"
      }
    >
      <IconActionButton asChild label="Uredi" tone="primary" className={actionClassName}>
        <Link to={getEditHref(importantDate.id)}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </Link>
      </IconActionButton>
      <DeleteRecordButton
        id={importantDate.id}
        formIdPrefix={mobile ? "delete-important-date-card" : "delete-important-date"}
        intent={ImportantDateIntents.Delete}
        title="Obrisati važan datum?"
        description="Datum će biti trajno uklonjen i više se neće prikazivati na početnoj stranici. Ovu radnju nije moguće vratiti."
        confirmLabel="Obriši datum"
        iconLabel="Obriši"
        className={actionClassName}
      />
    </div>
  );
}

function ReminderBadge({ nextReminderAt }: { nextReminderAt: Date | null }) {
  if (!nextReminderAt) {
    return null;
  }

  return (
    <Badge className="bg-primary/10 text-primary">
      <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
      Podsjetnik {formatDateTimeLong(nextReminderAt)}
    </Badge>
  );
}
