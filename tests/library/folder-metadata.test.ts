import assert from "node:assert/strict";
import { test } from "node:test";
import type { LibraryFile } from "../../lib/library/contracts";
import { libraryFolderMetadata } from "../../lib/library/folder-metadata";

const file: LibraryFile = {
  id: 1,
  title: "Revista",
  description: "",
  tags: "",
  active: true,
  privacy: "public",
  archived: false,
  updatedAt: "2026-09-01T12:00:00Z",
  modifiedAt: "2026-09-05T12:00:00Z",
  publishedAt: null,
  subcategoryId: 1,
  categoryId: 1,
  categoryName: "Academia",
  subcategoryName: "Revistas",
  cover: true,
  versionId: "current",
  version: 2,
  bytes: 2048,
  publicationIssues: [],
};

test("folder totals count distinct available files and prefer semantic modification time", () => {
  assert.deepEqual(
    libraryFolderMetadata(
      [
        file,
        file,
        {
          ...file,
          id: 2,
          bytes: 512,
          modifiedAt: null,
          updatedAt: "2026-09-06T12:00:00Z",
        },
        { ...file, id: 3, bytes: 99999, privacy: "private" },
        { ...file, id: 4, active: false },
        { ...file, id: 5, archived: true },
        { ...file, id: 6, versionId: null },
        { ...file, id: 7, publicationIssues: ["classification"] },
        { ...file, id: 8, title: "  " },
      ],
      "2026-09-02T12:00:00Z",
    ),
    {
      count: 2,
      bytes: 2560,
      modifiedAt: "2026-09-06T12:00:00.000Z",
    },
  );
  assert.equal(
    libraryFolderMetadata([file], "2026-09-02T12:00:00Z").modifiedAt,
    "2026-09-05T12:00:00.000Z",
  );
});

test("empty folders retain their actual modification date and folder edits can be newer than files", () => {
  assert.deepEqual(libraryFolderMetadata([], "2026-09-10T12:00:00Z"), {
    count: 0,
    bytes: 0,
    modifiedAt: "2026-09-10T12:00:00.000Z",
  });
  assert.equal(
    libraryFolderMetadata([file], "2026-09-10T12:00:00Z").modifiedAt,
    "2026-09-10T12:00:00.000Z",
  );
  assert.deepEqual(libraryFolderMetadata([]), {
    count: 0,
    bytes: 0,
    modifiedAt: null,
  });
});
