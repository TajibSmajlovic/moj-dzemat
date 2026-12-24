import { startTransition, useActionState, useOptimistic, type ReactNode } from "react";
import { useFetcher } from "react-router";

import { ArrowDown, ArrowUp, ArrowUpDown, Check } from "lucide-react";

import { IconActionButton } from "#app/components/admin/icon-action-button";
import { Button } from "#app/components/ui/button";

/**
   The order of a list that an editor changes by moving rows. A move shows at
   once, and the next one starts from it. Saves wait for each other, because one
   that arrived late would bring an older order back.
 */
export function useSavedOrder<Item extends { id: string }>(items: Item[], intent: string) {
  const { submit } = useFetcher();
  const [ids, show] = useOptimistic(items.map(({ id }) => id));
  const [, save] = useActionState(async (_: null, order: string[]) => {
    await submit({ intent, order: order.join(",") }, { method: "post" });

    return null;
  }, null);

  return {
    ordered: ids.flatMap((id) => items.find((item) => item.id === id) ?? []),
    exchange: (index: number) =>
      startTransition(() => {
        const order = swapped(ids, index);

        show(order);
        save(order);
      }),
  };
}

/** The ids with the ones at `index` and `index + 1` exchanged. */
function swapped(ids: string[], index: number): string[] {
  const [first, second] = ids.slice(index, index + 2);

  return first && second ? [...ids.slice(0, index), second, first, ...ids.slice(index + 2)] : ids;
}

export function ReorderToggle({
  reordering,
  onToggle,
}: {
  reordering: boolean;
  onToggle: VoidFunction;
}) {
  const Icon = reordering ? Check : ArrowUpDown;

  return (
    <Button
      type="button"
      variant="ghost"
      className="min-h-11"
      aria-pressed={reordering}
      onClick={onToggle}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {reordering ? "Gotovo" : "Promijeni redoslijed"}
    </Button>
  );
}

type MoveButtonsProps = {
  name: string;
  index: number;
  count: number;
  /** Swaps the rows at `index` and `index + 1`. */
  exchange: (index: number) => void;
};

export function MoveButtons({ name, index, count, exchange }: MoveButtonsProps) {
  return (
    <>
      <MoveButton
        label={`Pomjeri "${name}" gore`}
        onMove={index > 0 ? () => exchange(index - 1) : null}
      >
        <ArrowUp className="h-4 w-4" aria-hidden="true" />
      </MoveButton>
      <MoveButton
        label={`Pomjeri "${name}" dolje`}
        onMove={index < count - 1 ? () => exchange(index) : null}
      >
        <ArrowDown className="h-4 w-4" aria-hidden="true" />
      </MoveButton>
    </>
  );
}

/** Stays focusable at either end, or the keyboard would lose its place on the page. */
function MoveButton({
  label,
  onMove,
  children,
}: {
  label: string;
  onMove: VoidFunction | null;
  children: ReactNode;
}) {
  return (
    <IconActionButton
      label={label}
      aria-disabled={onMove === null}
      className="size-11 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      onClick={() => onMove?.()}
    >
      {children}
    </IconActionButton>
  );
}
