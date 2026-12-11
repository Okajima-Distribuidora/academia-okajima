import assert from "node:assert/strict";
import test from "node:test";
import { moveLayoutVideo } from "../../lib/studio/categories/layout-preview";

test("inline layout reorders immutably, inserts at the drop position and merges duplicate links", () => {
  const initial = {
    1: [{ id: 10 }, { id: 11 }, { id: 12 }],
    2: [{ id: 20 }],
    3: [],
  };
  const reordered = moveLayoutVideo(initial, 1, 1, 10, 3);
  assert.deepEqual(
    reordered[1].map((video) => video.id),
    [11, 12, 10],
  );
  assert.deepEqual(
    initial[1].map((video) => video.id),
    [10, 11, 12],
  );
  const moved = moveLayoutVideo(reordered, 1, 2, 10, 0);
  assert.deepEqual(
    moved[2].map((video) => video.id),
    [10, 20],
  );
  assert.deepEqual(
    moved[1].map((video) => video.id),
    [11, 12],
  );
  assert.deepEqual(moveLayoutVideo(initial, 1, 3, 11)[3], [{ id: 11 }]);
  const duplicate = { ...initial, 2: [{ id: 10 }, { id: 20 }] };
  assert.deepEqual(moveLayoutVideo(duplicate, 1, 2, 10, 0)[2], [
    { id: 10 },
    { id: 20 },
  ]);
  assert.equal(moveLayoutVideo(initial, 1, 1, 10, 0), initial);
  assert.equal(moveLayoutVideo(initial, 1, 1, 10, 1), initial);
  assert.equal(moveLayoutVideo(initial, 1, 2, 99), initial);
});

test("insertion gaps place video 3 between 1 and 2 only when applied", () => {
  const initial = { 1: [{ id: 1 }, { id: 2 }, { id: 3 }], 2: [] };
  assert.deepEqual(
    moveLayoutVideo(initial, 1, 1, 3, 1)[1].map((video) => video.id),
    [1, 3, 2],
  );
  assert.deepEqual(
    initial[1].map((video) => video.id),
    [1, 2, 3],
  );
  assert.deepEqual(
    moveLayoutVideo(initial, 1, 1, 1, 2)[1].map((video) => video.id),
    [2, 1, 3],
  );
  assert.deepEqual(
    moveLayoutVideo(initial, 1, 1, 3, 0)[1].map((video) => video.id),
    [3, 1, 2],
  );
  assert.deepEqual(
    moveLayoutVideo(initial, 1, 1, 1, 3)[1].map((video) => video.id),
    [2, 3, 1],
  );
  assert.deepEqual(moveLayoutVideo(initial, 1, 2, 3, 0)[2], [{ id: 3 }]);
  assert.equal(moveLayoutVideo(initial, 1, 1, 1, 4), initial);
  assert.equal(moveLayoutVideo(initial, 1, 1, 1, -1), initial);
});
