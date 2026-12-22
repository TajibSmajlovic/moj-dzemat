import { useEffect, useState, type DragEvent } from "react";

/**
   Images dropped on an area or pasted anywhere on the page. Spread
   `dropTarget` on the area. Pass `null` while no image can be added.
 */
export function useAddedImages(onAdd: ((files: File[]) => void) | null) {
  const [dragging, setDragging] = useState(false);

  usePastedImages(onAdd);

  return {
    dragging,
    dropTarget: {
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (!onAdd) return;
        event.preventDefault();
        setDragging(true);
      },
      onDragLeave: (event: DragEvent<HTMLElement>) => {
        const into = event.relatedTarget;

        if (!(into instanceof Node && event.currentTarget.contains(into))) setDragging(false);
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        event.preventDefault();
        setDragging(false);
        onAdd?.([...event.dataTransfer.files]);
      },
    },
  };
}

/** A paste that carries text stays with the field it was meant for. */
function usePastedImages(onAdd: ((files: File[]) => void) | null) {
  useEffect(() => {
    if (!onAdd) return;

    const handlePaste = (event: ClipboardEvent) => {
      const clipboard = event.clipboardData;

      if (!clipboard || event.defaultPrevented || clipboard.types.includes("text/plain")) return;

      const images = [...clipboard.files].filter((file) => file.type.startsWith("image/"));

      if (images.length === 0) return;

      event.preventDefault();
      onAdd(images);
    };

    document.addEventListener("paste", handlePaste);

    return () => document.removeEventListener("paste", handlePaste);
  }, [onAdd]);
}
