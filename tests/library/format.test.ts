import assert from "node:assert/strict";
import { test } from "node:test";
import { formatLibraryBytes } from "../../lib/library/format";

test("tamanhos distinguem zero, arquivos pequenos e fronteiras KB/MB/GB", () => {
  assert.equal(formatLibraryBytes(0), "0 KB");
  assert.equal(formatLibraryBytes(1), "1 KB");
  assert.equal(formatLibraryBytes(1024), "1 KB");
  assert.equal(formatLibraryBytes(1025), "2 KB");
  assert.equal(formatLibraryBytes(1024 ** 2), "1 MB");
  assert.equal(formatLibraryBytes(1024 ** 3), "1 GB");
});

test("tamanhos usam separadores pt-BR sem perder a unidade de arquivos grandes", () => {
  assert.equal(formatLibraryBytes(1.5 * 1024 ** 2), "1,5 MB");
  assert.equal(formatLibraryBytes(2.25 * 1024 ** 3), "2,3 GB");
  assert.equal(formatLibraryBytes(1234 * 1024 ** 3), "1.234 GB");
  assert.equal(formatLibraryBytes(Number.NaN), "0 KB");
  assert.equal(formatLibraryBytes(-1), "0 KB");
});
