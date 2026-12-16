interface Bounds {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export function mostVisiblePdfPage(
  frame: Bounds,
  pages: readonly (Bounds & { page: number })[],
) {
  let best: number | null = null;
  let bestArea = 0;
  for (const page of pages) {
    const width = Math.max(
      0,
      Math.min(frame.right, page.right) - Math.max(frame.left, page.left),
    );
    const height = Math.max(
      0,
      Math.min(frame.bottom, page.bottom) - Math.max(frame.top, page.top),
    );
    const area = width * height;
    if (area > bestArea) {
      best = page.page;
      bestArea = area;
    }
  }
  return best;
}
