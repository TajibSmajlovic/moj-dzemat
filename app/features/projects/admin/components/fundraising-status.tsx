import { useRef, useState } from "react";
import { useFetcher } from "react-router";

import { CircleCheck, CirclePause, CircleSlash, HandHeart } from "lucide-react";

import { EmptyState } from "#app/components/empty-state";
import { Button } from "#app/components/ui/button";
import { ConfirmDialog } from "#app/components/ui/confirm-action";
import { StatusMenu, type StatusOption } from "#app/features/projects/admin/components/status-menu";
import { FundingIntents } from "#app/features/projects/admin/project-intents";
import { PROJECT_STATUS_STYLE } from "#app/features/projects/components/project-status-badge";
import {
  FUNDRAISING_LABEL,
  PROJECT_FUNDRAISING,
  type ProjectFundraising,
} from "#app/features/projects/project-status";

const OPTIONS: StatusOption<ProjectFundraising>[] = [
  {
    value: "none",
    label: FUNDRAISING_LABEL.none,
    description: "Posjetioci ne vide ni iznos ni podatke za uplatu.",
    Icon: CircleSlash,
    className: PROJECT_STATUS_STYLE.preparing,
  },
  {
    value: "active",
    label: FUNDRAISING_LABEL.active,
    description: "Posjetioci vide iznos i podatke za uplatu.",
    Icon: HandHeart,
    className: PROJECT_STATUS_STYLE.active,
  },
  {
    value: "paused",
    label: FUNDRAISING_LABEL.paused,
    description: "Iznos ostaje uz napomenu, a podaci za uplatu se sklanjaju.",
    Icon: CirclePause,
    className: PROJECT_STATUS_STYLE.paused,
  },
  {
    value: "ended",
    label: FUNDRAISING_LABEL.ended,
    description: "Ostaje konačan iznos, a podaci za uplatu se sklanjaju.",
    Icon: CircleCheck,
    className: PROJECT_STATUS_STYLE.completed,
  },
];

type Ending = Exclude<ProjectFundraising, "active">;

const STOP: Record<Ending, { title: string; confirmLabel: string }> = {
  none: { title: "Isključiti prikupljanje?", confirmLabel: "Isključi prikupljanje" },
  paused: { title: "Obustaviti prikupljanje?", confirmLabel: "Obustavi prikupljanje" },
  ended: { title: "Završiti prikupljanje?", confirmLabel: "Završi prikupljanje" },
};

function useFundraisingChange() {
  const fetcher = useFetcher();
  const requested = fetcher.formData?.get("fundraising");

  return {
    requested: PROJECT_FUNDRAISING.find((status) => status === requested),
    change: (fundraising: ProjectFundraising) =>
      void fetcher.submit(
        { intent: FundingIntents.SetFundraising, fundraising },
        { method: "post" },
      ),
  };
}

/** Asks before payment details disappear from pages people may be paying from. */
export function FundraisingStatus({ fundraising }: { fundraising: ProjectFundraising }) {
  const { requested, change } = useFundraisingChange();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState(false);
  const [ending, setEnding] = useState<Ending>("paused");

  return (
    <>
      <StatusMenu
        label="Status prikupljanja"
        options={OPTIONS}
        value={requested ?? fundraising}
        onChange={(next) => {
          if (next === "active" || fundraising !== "active") {
            change(next);
          } else {
            setEnding(next);
            setAsking(true);
          }
        }}
        triggerRef={triggerRef}
      />
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={STOP[ending].title}
        description="Podaci za uplatu nestaju sa stranice projekta i iz povezanih sergija. Iznosi i račun ostaju sačuvani, pa prikupljanje možete ponovo uključiti."
        confirmLabel={STOP[ending].confirmLabel}
        returnFocusRef={triggerRef}
        onConfirm={() => change(ending)}
      />
    </>
  );
}

/** Takes the place of the amount and the account while a project needs no money. */
export function FundraisingOff({ hasEarlierData }: { hasEarlierData: boolean }) {
  const { requested, change } = useFundraisingChange();

  return (
    <EmptyState
      icon={HandHeart}
      heading="Ovaj projekat ne prikuplja novac"
      description={
        hasEarlierData
          ? "Raniji iznosi i račun su sačuvani i vraćaju se kad ponovo uključite prikupljanje."
          : "Kad uključite prikupljanje, ovdje unosite iznos, cilj i račun za uplate."
      }
      action={
        <Button
          type="button"
          className="min-h-11"
          disabled={requested !== undefined}
          onClick={() => change("active")}
        >
          Uključi prikupljanje
        </Button>
      }
    />
  );
}
