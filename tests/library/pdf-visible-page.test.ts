import assert from "node:assert/strict";
import test from "node:test";
import { mostVisiblePdfPage } from "../../lib/library/pdf-visible-page";

const frame = { top: 100, bottom: 700, left: 0, right: 600 };
test("continuous reading follows the page with the largest visible area", () => {
  assert.equal(
    mostVisiblePdfPage(frame, [
      { page: 1, top: -900, bottom: 200, left: 0, right: 600 },
      { page: 2, top: 224, bottom: 1324, left: 0, right: 600 },
      { page: 3, top: 1348, bottom: 2448, left: 0, right: 600 },
    ]),
    2,
  );
});
test("offscreen pages cannot become the active reading page", () => {
  assert.equal(
    mostVisiblePdfPage(frame, [
      { page: 1, top: 0, bottom: 50, left: 0, right: 600 },
      { page: 2, top: 100, bottom: 700, left: 601, right: 1200 },
    ]),
    null,
  );
  assert.equal(mostVisiblePdfPage(frame, []), null);
});
