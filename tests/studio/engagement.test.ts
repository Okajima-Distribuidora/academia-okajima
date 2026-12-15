import assert from "node:assert/strict";
import test from "node:test";
import {
  approvalRate,
  engagementToday,
  engagementWindow,
  isEngagementFormat,
} from "../../lib/studio/stats/engagement-contracts";

test("engagement: aprovação não inventa percentual sem avaliações", () => {
  assert.equal(approvalRate(0, 0), null);
  assert.equal(approvalRate(3, 1), 75);
  assert.equal(approvalRate(0, 2), 0);
  assert.equal(approvalRate(2, 0), 100);
});

test("engagement: períodos móveis terminam no instante da consulta", () => {
  const now = Date.parse("2026-12-14T15:45:00Z");
  assert.equal(engagementWindow({ period: "all" }, now), null);
  for (const [period, hours] of [
    ["24h", 24],
    ["7d", 168],
    ["28d", 672],
    ["90d", 2160],
  ] as const) {
    assert.deepEqual(engagementWindow({ period }, now), {
      start: now - hours * 3_600_000,
      end: now,
    });
  }
});

test("engagement: personalizado inclui os dias em Brasília e limita hoje ao instante atual", () => {
  const now = Date.parse("2026-12-14T15:45:00Z");
  assert.deepEqual(
    engagementWindow(
      { period: "custom", start: "2026-12-01", end: "2026-12-02" },
      now,
    ),
    {
      start: Date.parse("2026-12-01T03:00:00Z"),
      end: Date.parse("2026-12-03T03:00:00Z"),
    },
  );
  assert.deepEqual(
    engagementWindow(
      { period: "custom", start: "2026-12-14", end: "2026-12-14" },
      now,
    ),
    {
      start: Date.parse("2026-12-14T03:00:00Z"),
      end: now,
    },
  );
  assert.equal(
    engagementToday(Date.parse("2026-12-14T01:00:00Z")),
    "2026-12-13",
  );
});

test("engagement: rejeita datas inexistentes, incompletas, futuras e intervalos invertidos", () => {
  const now = Date.parse("2026-12-14T15:45:00Z");
  for (const [start, end] of [
    ["", "2026-12-01"],
    ["2026-02-30", "2026-03-01"],
    ["2026-12-14", "2026-12-01"],
    ["2026-12-14", "2026-12-15"],
    ["2019-12-31", "2020-01-01"],
    ["2026-1-01", "2026-01-02"],
  ]) {
    assert.throws(() =>
      engagementWindow({ period: "custom", start, end }, now),
    );
  }
});

test("engagement: aceita somente os formatos do dashboard", () => {
  for (const value of ["all", "videos", "shorts"])
    assert.ok(isEngagementFormat(value));
  for (const value of ["", "video", "private", "ALL"])
    assert.equal(isEngagementFormat(value), false);
});
