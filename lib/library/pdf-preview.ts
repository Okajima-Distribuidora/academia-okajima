import type {
  getDocument,
  PDFDocumentLoadingTask,
  RenderTask,
} from "pdfjs-dist";

export function startLibraryPdfPreview({
  src,
  canvas,
  loadPdf,
  onReady,
  onError,
}: {
  src: string;
  canvas: HTMLCanvasElement;
  loadPdf: typeof getDocument;
  onReady: () => void;
  onError: () => void;
}) {
  let active = true;
  let loading: PDFDocumentLoadingTask | undefined;
  let rendering: RenderTask | undefined;
  // Network, parsing and rendering failures are handled outside React's render
  // tree, so an unavailable preview never becomes a Next.js runtime exception.
  const finished = (async () => {
    try {
      loading = loadPdf({
        url: src,
        disableAutoFetch: true,
        disableStream: true,
      });
      const pdf = await loading.promise;
      if (!active) return;
      const page = await pdf.getPage(1);
      if (!active) return;
      const viewport = page.getViewport({
        scale: 480 / page.getViewport({ scale: 1 }).width,
      });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      rendering = page.render({ canvas, viewport });
      await rendering.promise;
      if (active) onReady();
    } catch {
      if (active) onError();
    }
  })();
  return {
    finished,
    dispose() {
      active = false;
      rendering?.cancel();
      if (loading) void loading.destroy().catch(() => {});
    },
  };
}
