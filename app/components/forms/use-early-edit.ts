import { useEffect, useEffectEvent, useRef } from "react";

/**
   Keeps an edit made before the page has loaded. React leaves it on screen but
   not in its state, and the next render would quietly restore the old value.
   Put the returned ref on every text field or select that has a `value` prop.
 */
export function useEarlyEdit<T extends { value: string }>(
  value: string,
  onEdit: (value: string) => void,
) {
  const ref = useRef<T>(null);

  const keepEdit = useEffectEvent(() => {
    const shown = ref.current?.value;

    if (shown !== undefined && shown !== value) onEdit(shown);
  });

  useEffect(() => {
    keepEdit();
  }, []);

  return ref;
}
