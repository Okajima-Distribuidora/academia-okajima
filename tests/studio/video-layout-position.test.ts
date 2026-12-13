import assert from "node:assert/strict";
import test from "node:test";
import { moveLayoutVideoToPosition } from "../../lib/studio/categories/layout-preview";

const ids = (items: { id: number }[]) => items.map((item) => item.id);

test("touch ordering uses final positions in both directions and keeps the source immutable", () => {
  const initial = { 1: [{ id: 1 }, { id: 2 }, { id: 3 }] };
  assert.deepEqual(
    ids(moveLayoutVideoToPosition(initial, 1, 1, 1, 1)[1]),
    [2, 1, 3],
  );
  assert.deepEqual(
    ids(moveLayoutVideoToPosition(initial, 1, 1, 3, 1)[1]),
    [1, 3, 2],
  );
  assert.deepEqual(
    ids(moveLayoutVideoToPosition(initial, 1, 1, 1, 2)[1]),
    [2, 3, 1],
  );
  assert.deepEqual(
    ids(moveLayoutVideoToPosition(initial, 1, 1, 3, 0)[1]),
    [3, 1, 2],
  );
  assert.deepEqual(ids(initial[1]), [1, 2, 3]);
  assert.equal(moveLayoutVideoToPosition(initial, 1, 1, 2, 1), initial);
});

test("position picker supports another group, an empty group and existing destination links", () => {
  const initial = { 1: [{ id: 1 }, { id: 2 }], 2: [{ id: 3 }], 3: [] };
  const moved = moveLayoutVideoToPosition(initial, 1, 2, 1, 1);
  assert.deepEqual(ids(moved[1]), [2]);
  assert.deepEqual(ids(moved[2]), [3, 1]);
  assert.deepEqual(ids(moveLayoutVideoToPosition(initial, 1, 3, 1, 0)[3]), [1]);
  const duplicated = { ...initial, 2: [{ id: 1 }, { id: 3 }] };
  const merged = moveLayoutVideoToPosition(duplicated, 1, 2, 1, 1);
  assert.deepEqual(ids(merged[1]), [2]);
  assert.deepEqual(ids(merged[2]), [3, 1]);
});

test("invalid touch destinations, missing videos and out-of-range positions preserve the preview", () => {
  const initial = { 1: [{ id: 1 }, { id: 2 }], 2: [] };
  for (const position of [-1, 2, 0.5, Number.NaN])
    assert.equal(
      moveLayoutVideoToPosition(initial, 1, 1, 1, position),
      initial,
    );
  assert.equal(moveLayoutVideoToPosition(initial, 1, 99, 1, 0), initial);
  assert.equal(moveLayoutVideoToPosition(initial, 1, 2, 99, 0), initial);
});
