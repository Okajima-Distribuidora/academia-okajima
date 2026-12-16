import assert from "node:assert/strict";
import test from "node:test";
import {
  relatedVideoSequence,
  type VideoPlacement,
} from "../../lib/home/related-video-order";

function row(
  id: number,
  subcategoryId: number,
  subcategoryOrder: number,
  videoOrder: number,
  time = 100,
): VideoPlacement {
  return { id, subcategoryId, subcategoryOrder, videoOrder, time };
}

test("related videos prioritize shared subcategories and manual order before dates", () => {
  const rows = [
    row(10, 20, 0, 0),
    row(3, 10, 1, 2, 900),
    row(1, 10, 1, 0, 10),
    row(2, 10, 1, 1, 300),
  ];
  assert.deepEqual(relatedVideoSequence(rows, 2), {
    relatedIds: [1, 3, 10],
    nextVideoId: 3,
  });
});

test("autoplay advances to the next configured subcategory and stops without cycling", () => {
  const rows = [
    row(1, 10, 0, 0),
    row(2, 10, 0, 1),
    row(3, 20, 1, 0),
    row(4, 20, 1, 1),
  ];
  let current: number | null = 1;
  const visited: number[] = [];
  while (current !== null) {
    assert.ok(
      !visited.includes(current),
      "autoplay must never revisit a video",
    );
    visited.push(current);
    current = relatedVideoSequence(rows, current).nextVideoId;
  }
  assert.deepEqual(visited, [1, 2, 3, 4]);
  assert.deepEqual(relatedVideoSequence(rows, 3), {
    relatedIds: [4, 1, 2],
    nextVideoId: 4,
  });
  assert.equal(relatedVideoSequence(rows, 4).nextVideoId, null);
});

test("multiple classifications never repeat the current video or any related video", () => {
  const rows = [
    row(1, 10, 0, 0),
    row(1, 20, 1, 1),
    row(2, 10, 0, 1),
    row(2, 20, 1, 0),
    row(3, 20, 1, 2),
  ];
  assert.deepEqual(relatedVideoSequence(rows, 1), {
    relatedIds: [2, 3],
    nextVideoId: 2,
  });
  assert.deepEqual(relatedVideoSequence(rows, 2), {
    relatedIds: [1, 3],
    nextVideoId: 3,
  });
});

test("ties follow the catalog fallback of newest publication then highest id", () => {
  const rows = [
    row(1, 10, 0, 5, 10),
    row(2, 10, 0, 5, 20),
    row(3, 10, 0, 5, 20),
  ];
  assert.deepEqual(relatedVideoSequence(rows, 3), {
    relatedIds: [2, 1],
    nextVideoId: 2,
  });
});

test("the next lesson remains visible beyond the twelve item limit", () => {
  const rows = Array.from({ length: 30 }, (_, index) =>
    row(index + 1, 10, 0, index),
  );
  const result = relatedVideoSequence(rows, 24);
  assert.equal(result.nextVideoId, 25);
  assert.equal(result.relatedIds.length, 12);
  assert.ok(result.relatedIds.includes(25));
  assert.ok(!result.relatedIds.includes(24));
  assert.deepEqual(relatedVideoSequence([], 24), {
    relatedIds: [],
    nextVideoId: null,
  });
});
