import type { Ref } from "react";

import { ChevronDown, type LucideIcon } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "#app/components/ui/dropdown-menu";
import { cn } from "#app/lib/cn";

export type StatusOption<Status extends string> = {
  value: Status;
  label: string;
  /** What choosing it means for the project or its visitors. */
  description: string;
  Icon: LucideIcon;
  /** Colors of the badge with this status. */
  className: string;
};

type StatusMenuProps<Status extends string> = {
  /** Names what the status is about, e.g. "Status radova". */
  label: string;
  options: StatusOption<Status>[];
  value: Status;
  onChange: (status: Status) => void;
  /** For returning focus after a question that a choice opens. */
  triggerRef?: Ref<HTMLButtonElement>;
};

/**
   The current status, which opens the others. A choice takes two clicks and
   says its effect first, so nobody changes it by looking around.
 */
export function StatusMenu<Status extends string>({
  label,
  options,
  value,
  onChange,
  triggerRef,
}: StatusMenuProps<Status>) {
  const current = options.find((option) => option.value === value);

  if (!current) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        ref={triggerRef}
        aria-label={`${label}: ${current.label}. Promijeni`}
        className={cn(
          "focus-visible:ring-ring relative inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-shadow after:absolute after:-inset-1.5 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
          current.className,
        )}
      >
        <current.Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {current.label}
        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-80 max-w-[calc(100vw-1.5rem)]">
        <DropdownMenuRadioGroup
          aria-label={label}
          value={value}
          onValueChange={(next) => {
            const chosen = options.find((option) => option.value === next);

            if (chosen && chosen.value !== value) onChange(chosen.value);
          }}
        >
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              <option.Icon aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block">{option.label}</span>
                <span className="text-muted-foreground block text-xs font-normal">
                  {option.description}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
