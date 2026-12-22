import type { ReactNode } from "react";

import { Checkbox } from "#app/components/ui/checkbox";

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
