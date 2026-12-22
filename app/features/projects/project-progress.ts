import type { PhaseStatus, ProjectFundraising } from "#app/features/projects/project-status";
import { dateToYmd, formatYmdLong } from "#app/lib/date";

export type FundingEntry = { raised: number | null; asOf: Date | null; goal: number | null };

export type ConfirmedFunding = { raised: number; asOf: Date; goal: number | null };

/** What visitors see about money: nothing until a total is confirmed, or when none is needed. */
export function publicFunding(
  fundraising: ProjectFundraising,
  latestEntry: FundingEntry | undefined,
): ConfirmedFunding | null {
  if (fundraising === "none" || !latestEntry) return null;

  const { raised, asOf, goal } = latestEntry;

  return raised === null || asOf === null ? null : { raised, asOf, goal };
}

type NewsSources = {
  funding: ConfirmedFunding | null;
  phases: { status: PhaseStatus; endsOn: Date | null }[];
  latestPostAt: Date | undefined;
};

/**
   When visitors last got something new: a published post, a confirmed
   amount, or a finished phase. Editing text is not news.
 */
export function lastNewsOn({ funding, phases, latestPostAt }: NewsSources): Date | null {
  const dates = [
    latestPostAt,
    funding?.asOf,
    ...phases.map((phase) => (phase.status === "completed" ? phase.endsOn : null)),
  ].filter((date) => date instanceof Date);

  return dates.length === 0 ? null : new Date(Math.max(...dates.map((date) => date.getTime())));
}

/** One stored date means the plan until the phase is completed, then the day it ended. */
export function phaseDateText({
  status,
  endsOn,
}: {
  status: PhaseStatus;
  endsOn: Date | null;
}): string | null {
  if (!endsOn) return null;

  const day = formatYmdLong(dateToYmd(endsOn));

  return status === "completed" ? `Završeno ${day}` : `Planirano do ${day}`;
}
