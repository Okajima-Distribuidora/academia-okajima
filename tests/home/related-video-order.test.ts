import assert from "node:assert/strict";
import test from "node:test";
import {
  prioritizeCompletedMaterials,
  relatedVideoSequence,
  type VideoPlacement,
  videoEndAction,
} from "../../lib/home/related-video-order";

test("reopening a completed final lesson prioritizes materials without autoplay", () => {
  assert.equal(
    prioritizeCompletedMaterials({
      videoCompleted: true,
      subcategoryComplete: true,
      hasMaterials: true,
    }),
    true,
  );
  assert.equal(
    prioritizeCompletedMaterials({
      videoCompleted: false,
      subcategoryComplete: true,
      hasMaterials: true,
    }),
    false,
  );
  assert.equal(
    prioritizeCompletedMaterials({
      videoCompleted: true,
      subcategoryComplete: false,
      hasMaterials: true,
    }),
    false,
  );
  assert.equal(
    prioritizeCompletedMaterials({
      videoCompleted: true,
      subcategoryComplete: true,
      hasMaterials: false,
    }),
    false,
  );
});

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
    subcategoryComplete: false,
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
    subcategoryComplete: false,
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
    subcategoryComplete: false,
  });
  assert.deepEqual(relatedVideoSequence(rows, 2), {
    relatedIds: [1, 3],
    nextVideoId: 3,
    subcategoryComplete: false,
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
    subcategoryComplete: false,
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
    subcategoryComplete: false,
  });
});

test("materials take priority at the subcategory boundary before another subcategory", () => {
  const rows = [row(1, 10, 0, 0), row(2, 10, 0, 1), row(3, 20, 1, 0)];
  assert.equal(relatedVideoSequence(rows, 1).subcategoryComplete, false);
  const boundary = relatedVideoSequence(rows, 2);
  assert.equal(boundary.subcategoryComplete, true);
  assert.equal(boundary.nextVideoId, 3);
  for (const autoPlay of [true, false]) {
    assert.equal(
      videoEndAction({
        ...boundary,
        hasMaterials: true,
        autoPlay,
        hasNextVideo: true,
      }),
      "materials",
    );
  }
  assert.equal(
    videoEndAction({
      ...boundary,
      hasMaterials: false,
      autoPlay: true,
      hasNextVideo: true,
    }),
    "next-video",
  );
});

test("materials do not interrupt lessons and remain available after the final video", () => {
  const rows = [row(1, 10, 0, 0), row(2, 10, 0, 1)];
  assert.equal(
    videoEndAction({
      ...relatedVideoSequence(rows, 1),
      hasMaterials: true,
      autoPlay: true,
      hasNextVideo: true,
    }),
    "next-video",
  );
  const last = relatedVideoSequence(rows, 2);
  assert.equal(last.subcategoryComplete, true);
  assert.equal(
    videoEndAction({
      ...last,
      hasMaterials: true,
      autoPlay: true,
      hasNextVideo: false,
    }),
    "materials",
  );
  assert.equal(
    videoEndAction({
      ...last,
      hasMaterials: false,
      autoPlay: true,
      hasNextVideo: false,
    }),
    "stop",
  );
  assert.equal(
    videoEndAction({
      ...last,
      hasMaterials: false,
      autoPlay: false,
      hasNextVideo: true,
    }),
    "stop",
  );
});
