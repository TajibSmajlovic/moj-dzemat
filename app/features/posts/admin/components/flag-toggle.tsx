import type { ReactNode } from "react";

import { Checkbox } from "#app/components/ui/checkbox";

/** Lays post options side by side when there is room, one per row in the narrow settings panel. */
export function FlagGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-x-4 gap-y-1">
      {children}
    </div>
  );
}

type FlagToggleProps = {
  id: string;
  name?: string;
  icon: ReactNode;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  describedBy?: string;
};

export function FlagToggle({
  id,
  name,
  icon,
  label,
  checked,
  onCheckedChange,
  disabled,
  describedBy,
}: FlagToggleProps) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium has-disabled:cursor-not-allowed has-disabled:opacity-70"
    >
      <Checkbox
        id={id}
        name={name}
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        disabled={disabled}
        aria-describedby={describedBy}
      />
      {icon}
      <span className="text-nowrap">{label}</span>
    </label>
  );
}
