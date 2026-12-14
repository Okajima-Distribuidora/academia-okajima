import assert from "node:assert/strict";
import test from "node:test";
import {
  requiresVideoCategory,
  VideoCategoryRequiredError,
} from "../../lib/studio/content/category-privacy";

test("ordinary videos require classification; Shorts keep independent visibility", () => {
  assert.equal(requiresVideoCategory(false, false), true);
  assert.equal(requiresVideoCategory(false, true), false);
  assert.equal(requiresVideoCategory(true, false), false);
  assert.equal(requiresVideoCategory(true, true), false);
  assert.match(new VideoCategoryRequiredError().message, /categoria ativa/);
});
