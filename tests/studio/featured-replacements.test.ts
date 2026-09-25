import assert from "node:assert/strict";
import test from "node:test";
import {
  type FeaturedState,
  reconcileFeaturedState,
} from "../../lib/studio/featured/replacement-rules";

const now = new Date("2026-09-23T12:00:00Z");
function fixture(): FeaturedState[] {
  return [1, 2, 3, 4, 5, 6].map((id) => ({
    id,
    has_category: true,
    featured: id <= 4 ? id : 0,
    featured_substitute_id: null,
    featured_reserved_position: null,
    featured_reserved_at: null,
    privacy: 0,
    approved: 1,
    converted: 1,
    is_movie: 0,
    is_short: 0,
    live_time: 0,
    upload_status: "ready",
    deleted_at: null,
    time: 100 - id,
    publication_date: 100 - id,
  }));
}
function visible(rows: FeaturedState[]) {
  return rows
    .filter((row) => row.privacy === 0 && row.featured > 0)
    .sort((a, b) => a.featured - b.featured)
    .map((row) => row.id);
}
function privatized() {
  const rows = fixture();
  rows[1].privacy = 1;
  return reconcileFeaturedState(rows, 4, now);
}

test("uncategorized videos cannot be selected or used as replacements", () => {
  const input = fixture();
  input[1].has_category = false;
  input[4].has_category = false;
  assert.throws(() => reconcileFeaturedState(input, 4, now, [1, 2, 3, 4]));
  assert.deepEqual(
    visible(reconcileFeaturedState(input, 4, now)),
    [1, 3, 4, 6],
  );
});

test("unlisted originals keep their reserved position and return when public", () => {
  const input = fixture();
  input[1].privacy = 2;
  const rows = reconcileFeaturedState(input, 4, now);
  assert.deepEqual(visible(rows), [1, 3, 4, 5]);
  assert.equal(rows[1].featured_reserved_position, 2);
  assert.equal(rows[1].featured_substitute_id, 5);
  rows[1].privacy = 0;
  assert.deepEqual(visible(reconcileFeaturedState(rows, 4, now)), [1, 2, 3, 4]);
});
test("persists the newest substitute last and reserves the original position", () => {
  const rows = privatized();
  assert.deepEqual(visible(rows), [1, 3, 4, 5]);
  assert.equal(rows[1].featured_reserved_position, 2);
  assert.equal(rows[1].featured_substitute_id, 5);
  assert.equal(rows[1].featured_reserved_at, now);
});
test("moving and saving the substitute retains the original reservation", () => {
  const moved = reconcileFeaturedState(privatized(), 4, now, [5, 1, 3, 4]);
  assert.deepEqual(visible(moved), [5, 1, 3, 4]);
  assert.equal(moved[1].featured_reserved_position, 2);
  assert.equal(moved[1].featured_substitute_id, 5);
  moved[1].privacy = 0;
  const restored = reconcileFeaturedState(moved, 4, now);
  assert.deepEqual(visible(restored), [1, 2, 3, 4]);
  assert.equal(restored[1].featured_reserved_position, null);
  assert.equal(restored[1].featured_substitute_id, null);
  assert.equal(restored[4].featured, 0);
});
test("repeated reconciliation is idempotent and newer uploads do not replace a persisted substitute", () => {
  const rows = privatized();
  rows[5].publication_date = 999;
  assert.deepEqual(reconcileFeaturedState(rows, 4, new Date()), rows);
});
test("removing the original mark releases the reservation and promotes the substitute", () => {
  const rows = privatized();
  rows[1].featured = 0;
  const next = reconcileFeaturedState(rows, 4, now);
  assert.equal(next[1].featured_reserved_position, null);
  next[1].privacy = 0;
  assert.deepEqual(visible(reconcileFeaturedState(next, 4, now)), [1, 3, 4, 5]);
});
test("an unavailable substitute is replaced without creating a nested reservation", () => {
  const rows = privatized();
  rows[4].privacy = 1;
  const next = reconcileFeaturedState(rows, 4, now);
  assert.equal(next[1].featured_substitute_id, 6);
  assert.equal(next[4].featured_reserved_position, null);
  assert.deepEqual(visible(next), [1, 3, 4, 6]);
});
test("a reduced count clamps the returning original to the last slot", () => {
  const rows = fixture();
  rows[3].privacy = 1;
  const reduced = reconcileFeaturedState(
    reconcileFeaturedState(rows, 4, now),
    2,
    now,
  );
  reduced[3].privacy = 0;
  assert.deepEqual(visible(reconcileFeaturedState(reduced, 2, now)), [1, 4]);
});
test("several private originals have distinct substitutes and can return", () => {
  const rows = fixture();
  rows[1].privacy = 1;
  rows[3].privacy = 1;
  const next = reconcileFeaturedState(rows, 4, now);
  assert.equal(next[1].featured_substitute_id, 5);
  assert.equal(next[3].featured_substitute_id, 6);
  next[1].privacy = 0;
  next[3].privacy = 0;
  assert.deepEqual(visible(reconcileFeaturedState(next, 4, now)), [1, 2, 3, 4]);
});
test("no available substitute preserves the reservation; stale or private selections are rejected", () => {
  const rows = fixture().slice(0, 4);
  rows[1].privacy = 1;
  const next = reconcileFeaturedState(rows, 4, now);
  assert.equal(next[1].featured_reserved_position, 2);
  assert.equal(next[1].featured_substitute_id, null);
  assert.throws(() => reconcileFeaturedState(next, 4, now, [1, 2]));
  assert.throws(() => reconcileFeaturedState(next, 4, now, [1, 1]));
});
