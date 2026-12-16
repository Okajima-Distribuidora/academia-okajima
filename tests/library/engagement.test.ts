import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mergePageTimes,
  readingProgress,
} from "../../lib/library/engagement-rules";

test("reading distinguishes opening, initiation and every consulted page", () => {
  assert.deepEqual(readingProgress({}, 2), {
    activeMs: 0,
    consulted: 0,
    started: false,
    completed: false,
  });
  assert.equal(readingProgress({ 1: 15000 }, 2).started, true);
  assert.equal(readingProgress({ 2: 15000 }, 2).completed, false);
  assert.equal(readingProgress({ 1: 30000, 2: 30000 }, 2).completed, true);
  assert.equal(readingProgress({ 1: 29999 }, 1).completed, false);
  assert.equal(readingProgress({ 1: 30000, 2: 29999 }, 2).completed, false);
  assert.equal(readingProgress({ 1: 5000 }, 1).consulted, 0);
});
test("cumulative checkpoints do not duplicate time and respect wall-clock budget", () => {
  const previous = { 1: 5000 };
  assert.deepEqual(mergePageTimes(previous, previous, 2, 10000), previous);
  assert.deepEqual(mergePageTimes(previous, { 1: 1000 }, 2, 10000), previous);
  assert.deepEqual(mergePageTimes(previous, { 1: 20000, 2: 10000 }, 2, 3000), {
    1: 8000,
    2: 0,
  });
  assert.deepEqual(
    mergePageTimes(previous, { 0: 10000, 3: 10000, 2: -1 }, 2, 10000),
    previous,
  );
});
