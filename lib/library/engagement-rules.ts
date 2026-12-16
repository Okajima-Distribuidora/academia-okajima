export const READING_STARTED_MS = 15_000;
export const PAGE_CONSULTED_MS = 30_000;
export const MAX_READING_SESSION_MS = 4 * 60 * 60 * 1000;
export type PageTimes = Record<string, number>;

// Cumulative snapshots make retries and out-of-order checkpoints harmless.
export function mergePageTimes(
  previous: PageTimes,
  incoming: PageTimes,
  pageCount: number,
  budget: number,
) {
  const result = { ...previous };
  let remaining = Math.max(0, Math.floor(budget));
  for (const [page, ms] of Object.entries(incoming)) {
    if (
      !/^[1-9]\d*$/.test(page) ||
      Number(page) < 1 ||
      Number(page) > pageCount ||
      !Number.isSafeInteger(ms) ||
      ms < 0
    )
      continue;
    const delta = Math.min(Math.max(0, ms - (previous[page] ?? 0)), remaining);
    result[page] = (previous[page] ?? 0) + delta;
    remaining -= delta;
  }
  return result;
}
export function readingProgress(pages: PageTimes, pageCount: number) {
  const activeMs = Object.values(pages).reduce((sum, ms) => sum + ms, 0);
  const consulted = Object.values(pages).filter(
    (ms) => ms >= PAGE_CONSULTED_MS,
  ).length;
  return {
    activeMs,
    consulted,
    started: activeMs >= READING_STARTED_MS,
    completed: pageCount > 0 && consulted === pageCount,
  };
}
