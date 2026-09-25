import assert from "node:assert/strict";
import test from "node:test";
import {
  getStudioVideoWarnings,
  studioVideoWarningLevels,
} from "../../lib/studio/content/warnings";

test("missing category has urgent color priority without changing warning identifiers", () => {
  assert.equal(studioVideoWarningLevels["missing-category"], "urgent");
  assert.equal(studioVideoWarningLevels["missing-description"], "warning");
});

test("returns every missing video metadata warning", () => {
  assert.deepEqual(
    getStudioVideoWarnings({
      hasCategory: false,
      description: "",
    }),
    ["missing-category", "missing-description"],
  );
});

test("returns no warnings when the video metadata is complete", () => {
  assert.deepEqual(
    getStudioVideoWarnings({
      hasCategory: true,
      description: "Descrição do vídeo",
    }),
    [],
  );
});

test("treats a whitespace-only description as missing", () => {
  assert.deepEqual(
    getStudioVideoWarnings({
      hasCategory: true,
      description: "   ",
    }),
    ["missing-description"],
  );
});
