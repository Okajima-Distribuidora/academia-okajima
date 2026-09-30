import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LIBRARY_MAX_BYTES,
  retainedVersionIds,
  validateUploadMetadata,
} from "../../lib/library/rules";

test("retention protects restored active version and keeps three total", () => {
  const versions = [1, 2, 3, 4].map((number) => ({ id: `v${number}`, number }));
  assert.deepEqual(
    [...retainedVersionIds(versions, "v4", "v1")],
    ["v4", "v1", "v3"],
  );
  assert.deepEqual(
    [...retainedVersionIds(versions, "v4", "v3")],
    ["v4", "v3", "v2"],
  );
  assert.deepEqual(
    [...retainedVersionIds(versions.slice(0, 1), "v1", null)],
    ["v1"],
  );
});
test("upload boundary accepts PDFs and raster covers only", () => {
  validateUploadMetadata("pdf", "application/pdf", LIBRARY_MAX_BYTES);
  validateUploadMetadata("cover", "image/webp", 100);
  for (const [kind, mime, bytes] of [
    ["pdf", "text/plain", 1],
    ["pdf", "application/pdf", 0],
    ["pdf", "application/pdf", LIBRARY_MAX_BYTES + 1],
    ["cover", "image/svg+xml", 100],
    ["video", "application/pdf", 100],
  ] as const)
    assert.throws(() => validateUploadMetadata(kind, mime, bytes));
});

test("PDF permite 100 MB e capa permanece limitada a 5 MB", () => {
  validateUploadMetadata("pdf", "application/pdf", 100 * 1024 * 1024);
  assert.throws(() =>
    validateUploadMetadata("pdf", "application/pdf", 100 * 1024 * 1024 + 1),
  );
  validateUploadMetadata("cover", "image/jpeg", 5 * 1024 * 1024);
  assert.throws(() =>
    validateUploadMetadata("cover", "image/jpeg", 5 * 1024 * 1024 + 1),
  );
});
