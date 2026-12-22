import { useCallback, useEffect, useRef, useState } from "react";

import {
  prepareImageTextReader,
  readImageText,
  releaseImageTextReader,
  type ImageText,
} from "#app/features/posts/admin/image-text-reader";

export type ReadingState =
  | { phase: "idle" }
  | { phase: "preparing" }
  | { phase: "reading"; percent: number }
  | { phase: "done" }
  | { phase: "failed" };

/**
   Reads text from one photo at a time and reports progress for the status
   line. Starting a new read makes the previous one stale: its progress and
   result are dropped. `onText` uses the text and says whether it was usable.
 */
export function useImageReading() {
  const [state, setState] = useState<ReadingState>({ phase: "idle" });
  const latestReadRef = useRef(0);

  const read = useCallback((file: File | undefined, onText: (text: ImageText) => boolean) => {
    latestReadRef.current += 1;

    if (!file) {
      setState({ phase: "idle" });

      return;
    }

    const readId = latestReadRef.current;
    const isLatest = () => readId === latestReadRef.current;

    setState({ phase: "preparing" });
    readImageText(file, (percent) => {
      if (isLatest()) setState({ phase: "reading", percent });
    })
      .then((text) => {
        if (isLatest()) setState({ phase: onText(text) ? "done" : "failed" });
      })
      .catch(() => {
        if (isLatest()) setState({ phase: "failed" });
      });
  }, []);

  return { state, read };
}

/** Loads the engine ahead of the first read while `enabled`, and frees it when the form closes. */
export function useImageReaderEngine(enabled: boolean) {
  useEffect(() => {
    if (enabled) prepareImageTextReader().catch(() => undefined);
  }, [enabled]);

  useEffect(() => releaseImageTextReader, []);
}

type ReadingMessages = { reading: string; done: string; failed: string };

/** The status line for a read; nothing while idle. */
export function readingStatusText(state: ReadingState, messages: ReadingMessages): string | null {
  switch (state.phase) {
    case "idle": {
      return null;
    }
    case "preparing": {
      return "Pripremam čitanje…";
    }
    case "reading": {
      return `${messages.reading}… ${state.percent}%`;
    }
    case "done": {
      return messages.done;
    }
    case "failed": {
      return messages.failed;
    }
  }
}
