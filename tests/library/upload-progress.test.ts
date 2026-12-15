import assert from "node:assert/strict";
import test from "node:test";
import { libraryTransferProgress } from "../../lib/library/upload-progress";

test("PDF and thumbnails share one byte-weighted progress value", () => {
  // A 900-byte PDF followed by a 100-byte thumbnail.
  assert.equal(libraryTransferProgress(0, 450, 1000), 42);
  assert.equal(libraryTransferProgress(0, 900, 1000), 85);
  assert.equal(libraryTransferProgress(900, 0, 1000), 85);
  assert.equal(libraryTransferProgress(900, 50, 1000), 90);
  assert.equal(libraryTransferProgress(1000, 0, 1000), 95);
});

test("retry includes completed transfers without restarting at zero", () => {
  assert.equal(libraryTransferProgress(900, 0, 1000), 85);
  assert.equal(libraryTransferProgress(900, 100, 1000), 95);
});

test("transfer never reports completion before server finalization", () => {
  assert.equal(libraryTransferProgress(0, 1000, 1000), 95);
  assert.equal(libraryTransferProgress(1000, 1000, 1000), 95);
  assert.equal(libraryTransferProgress(0, -100, 1000), 0);
  assert.equal(libraryTransferProgress(0, 0, 0), 0);
});
