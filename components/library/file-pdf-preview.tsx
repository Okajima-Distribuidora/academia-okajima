"use client";

import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { startLibraryPdfPreview } from "@/lib/library/pdf-preview";

GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export default function FilePdfPreview({
  src,
  onError,
  onReady,
}: {
  src: string;
  onError: () => void;
  onReady: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!canvas.current) return;
    const preview = startLibraryPdfPreview({
      src,
      canvas: canvas.current,
      loadPdf: getDocument,
      onReady: () => {
        setReady(true);
        onReady();
      },
      onError,
    });
    return preview.dispose;
  }, [src, onReady, onError]);
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden [&_canvas]:size-full! [&_canvas]:object-contain"
    >
      {!ready && (
        <Skeleton className="absolute inset-0 size-full rounded-none" />
      )}
      <canvas ref={canvas} />
    </div>
  );
}
