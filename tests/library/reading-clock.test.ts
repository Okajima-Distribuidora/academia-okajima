import assert from "node:assert/strict";
import test from "node:test";
import { readingProgress } from "../../lib/library/engagement-rules";
import { createReadingClock } from "../../lib/library/reading-clock";

test("only thirty seconds of focused reading qualify a page", () => {
  const clock = createReadingClock(0);
  let ms = clock.sample(0, 1, true);
  for (let now = 1000; now <= 29000; now += 1000)
    ms += clock.sample(now, 1, true);
  assert.equal(readingProgress({ 1: ms }, 1).completed, false);
  ms += clock.sample(30000, 1, true);
  assert.equal(readingProgress({ 1: ms }, 1).completed, true);
});

test("blur or switching tabs pauses immediately and never counts the return interval", () => {
  for (const hiddenMs of [500, 1000, 60000]) {
    const clock = createReadingClock(0);
    clock.sample(0, 1, true);
    assert.equal(clock.sample(1000, 1, true), 1000);
    clock.pause(1000);
    // Even a checkpoint that sees stale browser focus cannot resume the clock.
    assert.equal(clock.sample(1500, 1, true), 0);
    const resumedAt = 1500 + hiddenMs;
    clock.resume(resumedAt);
    assert.equal(clock.sample(resumedAt, 1, true), 0);
    assert.equal(clock.sample(resumedAt + 1000, 1, true), 1000);
  }
});

test("loading, page changes and suspended timers never become reading time", () => {
  const clock = createReadingClock(0);
  clock.sample(0, 1, true);
  assert.equal(clock.sample(1000, null, false), 0);
  assert.equal(clock.sample(2000, 2, true), 0);
  assert.equal(clock.sample(3000, 2, true), 1000);
  assert.equal(clock.sample(10000, 2, true), 0);
  clock.reset(10000);
  assert.equal(clock.sample(11000, 2, true), 0);
});
