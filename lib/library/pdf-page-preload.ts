interface PdfDocument {
  numPages: number;
  getPage: (page: number) => Promise<{
    getOperatorList: () => Promise<unknown>;
  }>;
}

const prepared = new WeakMap<PdfDocument, Map<number, Promise<void>>>();

// Use PDF.js's own resource cache; no extra canvases or reading events.
export async function preloadAdjacentPdfPages(
  pdf: PdfDocument,
  currentPage: number,
  cancelled: () => boolean = () => false,
) {
  let cache = prepared.get(pdf);
  if (!cache) {
    cache = new Map();
    prepared.set(pdf, cache);
  }
  for (const page of [currentPage + 1, currentPage - 1]) {
    if (cancelled()) return;
    if (page < 1 || page > pdf.numPages) continue;
    let task = cache.get(page);
    if (!task) {
      task = pdf.getPage(page).then(async (value) => {
        if (!cancelled()) await value.getOperatorList();
        else throw new Error("Preload cancelled");
      });
      cache.set(page, task);
    }
    try {
      await task;
    } catch {
      // A speculative failure must not interrupt the current page or retries.
      cache.delete(page);
    }
  }
}
