import type { Block, Worker as OcrWorker } from "tesseract.js";

import { OCR_ASSETS_PATH, OCR_WORKER_FILE } from "#app/features/posts/admin/ocr-assets";

/**
   Free, local text recognition for photos added to a post. Runs
   tesseract.js in a Web Worker with the Bosnian model; the photo never
   leaves the browser. The engine (about 2.5 MB compressed) loads on first
   use and stays ready while the form is open.
 */

export type ImageTextLine = { text: string; height: number };
export type ImageText = { text: string; lines: ImageTextLine[] };

/** Tesseract handles poster-sized text well at this size; bigger only costs time and memory. */
const MAX_EDGE_PX = 2000;

let engine: Promise<OcrWorker> | undefined;
let jobCounter = 0;
const progressListeners = new Map<string, (percent: number) => void>();

async function startEngine(): Promise<OcrWorker> {
  const { createWorker, OEM, PSM } = await import("tesseract.js");

  const worker = await createWorker("bos", OEM.LSTM_ONLY, {
    workerPath: `${OCR_ASSETS_PATH}/${OCR_WORKER_FILE}`,
    corePath: OCR_ASSETS_PATH,
    langPath: OCR_ASSETS_PATH,
    // A blob: worker would need a wider CSP and would not get the /admin policy.
    workerBlobURL: false,
    // HTTP revalidation already caches the files; IndexedDB would keep a stale model.
    cacheMethod: "none",
    logger: ({ status, progress, userJobId }) => {
      if (status === "recognizing text") {
        progressListeners.get(userJobId)?.(Math.round(progress * 100));
      }
    },
    // Failures reach the awaiting caller; without a handler tesseract.js also throws globally.
    errorHandler: () => undefined,
  });

  // tesseract.js defaults to one uniform text block. Posters mix sizes and
  // columns, and automatic segmentation read 10 of 10 test obituaries
  // where the default read 1.
  await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });

  return worker;
}

/** Starts loading the engine; later calls reuse it. A failed load is retried next time. */
export function prepareImageTextReader(): Promise<OcrWorker> {
  engine ??= startEngine().catch((error: unknown) => {
    engine = undefined;
    throw error;
  });

  return engine;
}

export function releaseImageTextReader(): void {
  const current = engine;

  engine = undefined;
  void current?.then((worker) => worker.terminate()).catch(() => undefined);
}

export async function readImageText(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ImageText> {
  jobCounter += 1;
  const jobId = `image-text-${jobCounter}`;

  if (onProgress) progressListeners.set(jobId, onProgress);

  try {
    const [worker, image] = await Promise.all([prepareImageTextReader(), drawForReading(file)]);
    const { data } = await worker.recognize(image, {}, { text: true, blocks: true }, jobId);

    return { text: data.text, lines: linesOf(data.blocks) };
  } finally {
    progressListeners.delete(jobId);
  }
}

/**
   Decodes the photo upright (browsers apply its EXIF orientation) and
   draws it at most MAX_EDGE_PX on the long edge. The full-size photo never
   goes into a canvas: iPhone Safari caps canvas area below a 24 MP photo.
 */
async function drawForReading(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);

  try {
    const image = new Image();

    image.src = url;
    await image.decode();

    const scale = Math.min(1, MAX_EDGE_PX / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");

    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

    const context = canvas.getContext("2d");

    if (!context) throw new Error("Canvas 2D context is unavailable.");

    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function linesOf(blocks: Block[] | null): ImageTextLine[] {
  return (blocks ?? [])
    .flatMap((block) => block.paragraphs)
    .flatMap((paragraph) => paragraph.lines)
    .map((line) => ({ text: line.text.trim(), height: line.bbox.y1 - line.bbox.y0 }))
    .filter((line) => line.text.length > 0);
}
