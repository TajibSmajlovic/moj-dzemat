import type { ReactNode } from "react";
import { useFetcher } from "react-router";

import { IconActionButton } from "#app/components/admin/icon-action-button";
import { IntentInput } from "#app/lib/intent";

type IconActionButtonTone = "default" | "primary" | "secondary" | "destructive";

type OptimisticToggleIconButtonProps = {
  /** Form `intent` value submitted alongside the toggle. */
  intent: string;
  /** Record id submitted alongside the toggle. */
  id: string;
  version?: string;
  /** Current persisted state. The button optimistically flips while pending. */
  active: boolean;
  tone: IconActionButtonTone;
  /** aria-label / title shown when the button is currently `active`. */
  activeLabel: string;
  /** aria-label / title when inactive. Defaults to `activeLabel`. */
  inactiveLabel?: string;
  /** Icon shown when the button is currently `active`. */
  activeIcon: ReactNode;
  /** Icon shown when inactive. Defaults to `activeIcon`. */
  inactiveIcon?: ReactNode;
  className?: string;
};

/**
 * Submits `{ intent, id }` via a `useFetcher` form and renders an
 * `IconActionButton` whose pressed state, label and icon are flipped
 * optimistically while the request is in flight. The route shows the action's
 * toast with `withActionToast`.
 */
export function OptimisticToggleIconButton({
  intent,
  id,
  version,
  active,
  tone,
  activeLabel,
  inactiveLabel = activeLabel,
  activeIcon,
  inactiveIcon = activeIcon,
  className,
}: OptimisticToggleIconButtonProps) {
  const fetcher = useFetcher();

  const optimisticActive =
    fetcher.formData?.get("intent") === intent && fetcher.formData.get("id") === id
      ? !active
      : active;

  const label = optimisticActive ? activeLabel : inactiveLabel;
  const icon = optimisticActive ? activeIcon : inactiveIcon;

  return (
    <fetcher.Form method="post" className="inline">
      <IntentInput intent={intent} />
      <input type="hidden" name="id" value={id} />
      {version ? <input type="hidden" name="version" value={version} /> : null}

      <IconActionButton
        type="submit"
        label={label}
        tone={tone}
        active={optimisticActive}
        aria-pressed={optimisticActive}
        className={className}
      >
        {icon}
      </IconActionButton>
    </fetcher.Form>
  );
}
