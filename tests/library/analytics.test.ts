import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildLibraryAnalytics,
  type ReadingSession,
} from "../../lib/library/analytics-rules";
import { analyticsWindow } from "../../lib/studio/stats/analytics-contracts";

const now = Date.parse("2026-09-30T15:30:00Z");
const at = new Date("2026-09-30T14:00:00Z");
function session(
  user: number,
  version: number,
  pages: Record<string, number>,
  created_at = at,
): ReadingSession {
  return {
    user_id: user,
    version_id: `v${version}`,
    version: { number: version },
    page_count: 2,
    page_ms: pages,
    created_at,
    updated_at: created_at,
  };
}

test("analytics isolates PDF versions and accumulates repeated sessions of the same version", () => {
  const report = buildLibraryAnalytics(
    "28d",
    1,
    [
      session(1, 1, { 1: 5000 }),
      session(1, 2, { 2: 5000 }),
      session(2, 1, { 1: 15000 }),
      session(2, 1, { 1: 15000, 2: 30000 }),
    ],
    [{ user_id: 3, created_at: at }],
    [{ user_id: 4, created_at: at }],
    now,
  );
  assert.equal(report.summary.views, 4);
  assert.equal(report.summary.viewers, 2);
  assert.equal(report.summary.completed, 1);
  assert.equal(report.summary.readers, 1);
  assert.equal(report.rows[0].reading?.completed, false);
  assert.equal(report.rows[1].reading?.completed, true);
  assert.equal(report.rows[1].activeMs, 60000);
  assert.equal(report.rows[2].reading, null);
  assert.equal(report.rows[2].downloads, 1);
  assert.equal(report.rows[3].comments, 1);
});

test("analytics respects period boundaries, fills empty hours and uses Sao Paulo days", () => {
  const { start, end } = analyticsWindow("24h", now);
  const report = buildLibraryAnalytics(
    "24h",
    1,
    [
      session(1, 1, {}, new Date(start - 1)),
      session(2, 1, {}, new Date(start)),
      session(3, 1, {}, new Date(end)),
    ],
    [],
    [],
    now,
  );
  assert.equal(report.summary.views, 1);
  assert.equal(report.history.length, 24);
  assert.equal(
    report.history.reduce((sum, p) => sum + p.views, 0),
    1,
  );
  const daily = buildLibraryAnalytics(
    "7d",
    1,
    [session(1, 1, {}, new Date("2026-09-30T02:00:00Z"))],
    [],
    [],
    now,
  );
  assert.equal(daily.history.find((p) => p.date === "2026-09-29")?.views, 1);
});

test("analytics paginates deterministically, clamps pages and handles empty/malformed reading data", () => {
  const sessions = Array.from({ length: 21 }, (_, i) => session(i + 1, 1, {}));
  const report = buildLibraryAnalytics("28d", 999, sessions, [], [], now);
  assert.equal(report.page, 2);
  assert.equal(report.total, 21);
  assert.deepEqual(
    report.rows.map((row) => row.userId),
    [21],
  );
  const empty = buildLibraryAnalytics("28d", 2, [], [], [], now);
  assert.equal(empty.page, 1);
  assert.equal(empty.summary.views, 0);
  const malformed = buildLibraryAnalytics(
    "28d",
    1,
    [session(1, 1, { 0: 90000, 3: 90000, 1: -5, 2: 5000 })],
    [],
    [],
    now,
  );
  assert.equal(malformed.rows[0].reading?.consulted, 0);
  assert.equal(malformed.rows[0].activeMs, 5000);
});
