"use client";

import { pdfjs } from "react-pdf";
import {
  LIBRARY_THUMBNAIL_HEIGHT,
  LIBRARY_THUMBNAIL_WIDTH,
} from "./image-thumbnail";
import { validateUploadMetadata } from "./rules";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export async function createPdfThumbnail(file: File, signal: AbortSignal) {
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  const task = pdfjs.getDocument({ data });
  const abort = () => {
    void task.destroy();
  };
  signal.addEventListener("abort", abort, { once: true });
  const canvas = document.createElement("canvas");
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    signal.throwIfAborted();
    const original = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: Math.max(
        LIBRARY_THUMBNAIL_WIDTH / original.width,
        LIBRARY_THUMBNAIL_HEIGHT / original.height,
      ),
    });
    canvas.width = LIBRARY_THUMBNAIL_WIDTH;
    canvas.height = LIBRARY_THUMBNAIL_HEIGHT;
    // Crop to the card ratio, keeping the top edge of the rotated first page.
    await page.render({
      canvas,
      viewport,
      transform: [
        1,
        0,
        0,
        1,
        (LIBRARY_THUMBNAIL_WIDTH - viewport.width) / 2,
        0,
      ],
      background: "#ffffff",
    }).promise;
    signal.throwIfAborted();
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (value) =>
          value
            ? resolve(value)
            : reject(new Error("Falha ao gerar miniatura.")),
        "image/jpeg",
        0.85,
      );
    });
    signal.throwIfAborted();
    validateUploadMetadata("cover", blob.type, blob.size);
    return new File([blob], "primeira-pagina.jpg", { type: blob.type });
  } finally {
    signal.removeEventListener("abort", abort);
    await task.destroy();
    canvas.width = 0;
    canvas.height = 0;
  }
}
