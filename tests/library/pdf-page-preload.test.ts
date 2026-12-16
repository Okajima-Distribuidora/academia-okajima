import assert from "node:assert/strict";
import test from "node:test";
import { preloadAdjacentPdfPages } from "../../lib/library/pdf-page-preload";

test("preloads only adjacent pages, next first, and reuses prepared resources", async () => {
  const calls: number[] = [];
  const pdf = {
    numPages: 5,
    async getPage(page: number) {
      calls.push(page);
      return { async getOperatorList() {} };
    },
  };
  await preloadAdjacentPdfPages(pdf, 2);
  await preloadAdjacentPdfPages(pdf, 2);
  assert.deepEqual(calls, [3, 1]);
  await preloadAdjacentPdfPages(pdf, 1);
  await preloadAdjacentPdfPages(pdf, 5);
  assert.deepEqual(calls, [3, 1, 2, 4]);
});

test("speculative failures are silent and retryable", async () => {
  let attempts = 0;
  const pdf = {
    numPages: 2,
    async getPage() {
      attempts++;
      return {
        async getOperatorList() {
          if (attempts === 1) throw new Error("Unavailable page");
        },
      };
    },
  };
  await preloadAdjacentPdfPages(pdf, 1);
  await preloadAdjacentPdfPages(pdf, 1);
  await preloadAdjacentPdfPages(pdf, 1);
  assert.equal(attempts, 2);
});

test("cancelling after a document change stops remaining preparation", async () => {
  let cancelled = false;
  const calls: number[] = [];
  const pdf = {
    numPages: 5,
    async getPage(page: number) {
      calls.push(page);
      return {
        async getOperatorList() {
          cancelled = true;
        },
      };
    },
  };
  await preloadAdjacentPdfPages(pdf, 2, () => cancelled);
  assert.deepEqual(calls, [3]);
  const other = { ...pdf };
  cancelled = false;
  await preloadAdjacentPdfPages(other, 2, () => cancelled);
  assert.deepEqual(calls, [3, 3]);
});
