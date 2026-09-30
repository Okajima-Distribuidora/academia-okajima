import assert from "node:assert/strict";
import test from "node:test";
import { queryKeys } from "../../lib/query/keys";
import {
  analyticsWindow,
  formatWatchHours,
} from "../../lib/studio/stats/analytics-contracts";

test("short watch times are not rounded to zero hours", () => {
  assert.equal(formatWatchHours(10.152 / 3600), "10 s");
  assert.equal(formatWatchHours(75 / 3600), "1 min 15 s");
  assert.equal(formatWatchHours(1.5), "1 h 30 min");
  assert.equal(formatWatchHours(0), "0 s");
});

test("analytics periods include the current partial hour", () => {
  const now = Date.parse("2026-09-24T18:43:11Z");
  for (const [period, hours] of [
    ["24h", 24],
    ["7d", 168],
    ["28d", 672],
  ] as const) {
    const window = analyticsWindow(period, now);
    assert.equal(window.end, now);
    assert.equal(Math.ceil((window.end - window.start) / 3_600_000), hours);
    assert.equal(window.start % 3_600_000, 0);
  }
});

test("analytics windows remain valid across midnight and year boundaries", () => {
  const window = analyticsWindow("7d", Date.parse("2027-01-01T00:10:00Z"));
  assert.equal(
    new Date(window.start).toISOString(),
    "2026-12-25T01:00:00.000Z",
  );
});

test("analytics cache isolates video, period and page", () => {
  const key = queryKeys.studio.analytics("video-a", "28d", 1);
  assert.notDeepEqual(key, queryKeys.studio.analytics(undefined, "28d", 1));
  assert.notDeepEqual(key, queryKeys.studio.analytics("video-b", "28d", 1));
  assert.notDeepEqual(key, queryKeys.studio.analytics("video-a", "7d", 1));
  assert.notDeepEqual(key, queryKeys.studio.analytics("video-a", "28d", 2));
});
