import assert from "node:assert/strict";
import test from "node:test";
import { videoDownloadDisposition } from "../../lib/studio/content/download-filename";

test("thumbnail downloads retain the image extension", () => {
  for (const extension of ["jpg", "png", "webp"] as const) {
    const header = videoDownloadDisposition(
      "Institucional - miniatura",
      extension,
    );
    assert.ok(
      header.includes(`filename="Institucional - miniatura.${extension}"`),
    );
    assert.ok(!header.includes(".mp4"));
  }
});

test("download uses database title and supports accented names", () => {
  const header = videoDownloadDisposition("Institucional 2025");
  assert.match(header, /filename="Institucional 2025.mp4"/);
  assert.match(
    videoDownloadDisposition("Análises"),
    /filename\*=UTF-8''An%C3%A1lises.mp4/,
  );
});

test("download filename cannot inject headers or paths", () => {
  const header = videoDownloadDisposition('Teste/arquivo\\nome"\r\n:video');
  assert.doesNotMatch(header, /[\r\n]/);
  assert.match(header, /filename="Teste_arquivo_nome____video.mp4"/);
  assert.match(videoDownloadDisposition("..."), /filename="video.mp4"/);
});
