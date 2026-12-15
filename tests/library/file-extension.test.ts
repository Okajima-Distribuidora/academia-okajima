import assert from "node:assert/strict";
import test from "node:test";
import { libraryFileExtension } from "../../lib/library/file-extension";

test("file extension uses the original filename, independent of its display title", () => {
  assert.equal(libraryFileExtension("Revista.2026.PDF"), "pdf");
  assert.equal(libraryFileExtension(" Planilha.XLSX "), "xlsx");
  assert.equal(
    libraryFileExtension("documento.docx", "application/pdf"),
    "docx",
  );
  assert.equal(libraryFileExtension("arquivo.desconhecido"), "desconhecido");
});

test("missing extensions use the stored MIME and unidentified files remain generic", () => {
  assert.equal(libraryFileExtension(null, "application/pdf"), "pdf");
  assert.equal(
    libraryFileExtension("arquivo", "IMAGE/PNG; charset=binary"),
    "png",
  );
  assert.equal(
    libraryFileExtension("arquivo", "application/octet-stream"),
    null,
  );
  assert.equal(libraryFileExtension(null, null), null);
  assert.equal(libraryFileExtension(null, "constructor"), null);
  assert.equal(libraryFileExtension("arquivo."), null);
});
