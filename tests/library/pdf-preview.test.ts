import assert from "node:assert/strict";
import test from "node:test";
import type { getDocument } from "pdfjs-dist";
import { startLibraryPdfPreview } from "../../lib/library/pdf-preview";

function fixture(load: () => unknown) {
  let ready = 0;
  let errors = 0;
  const canvas = { width: 0, height: 0 } as HTMLCanvasElement;
  const preview = startLibraryPdfPreview({
    src: "/api/library/5/access?kind=pdf",
    canvas,
    loadPdf: load as typeof getDocument,
    onReady: () => {
      ready++;
    },
    onError: () => {
      errors++;
    },
  });
  return { preview, canvas, state: () => ({ ready, errors }) };
}

test("503 and invalid PDF failures resolve silently to the fallback", async () => {
  for (const message of [
    "Unexpected server response (503)",
    "Invalid PDF structure",
  ]) {
    const item = fixture(() => ({
      promise: Promise.reject(new Error(message)),
      destroy: async () => {},
    }));
    await assert.doesNotReject(item.preview.finished);
    assert.deepEqual(item.state(), { ready: 0, errors: 1 });
    item.preview.dispose();
  }
});

test("a valid first page renders; render failures also use the fallback", async () => {
  for (const failRender of [false, true]) {
    const item = fixture(() => ({
      promise: Promise.resolve({
        getPage: async (number: number) => {
          assert.equal(number, 1);
          return {
            getViewport: ({ scale }: { scale: number }) => ({
              width: 600 * scale,
              height: 800 * scale,
            }),
            render: () => ({
              promise: failRender
                ? Promise.reject(new Error("render failed"))
                : Promise.resolve(),
              cancel() {},
            }),
          };
        },
      }),
      destroy: async () => {},
    }));
    await item.preview.finished;
    assert.equal(item.canvas.width, 480);
    assert.equal(item.canvas.height, 640);
    assert.deepEqual(item.state(), {
      ready: failRender ? 0 : 1,
      errors: failRender ? 1 : 0,
    });
    item.preview.dispose();
  }
});

test("unmounting cancels work and suppresses late errors, including cleanup failures", async () => {
  let reject: (error: Error) => void = () => {};
  let destroyed = false;
  const item = fixture(() => ({
    promise: new Promise((_, fail) => {
      reject = fail;
    }),
    destroy: async () => {
      destroyed = true;
      throw new Error("worker already stopped");
    },
  }));
  item.preview.dispose();
  reject(new Error("request aborted"));
  await item.preview.finished;
  assert.ok(destroyed);
  assert.deepEqual(item.state(), { ready: 0, errors: 0 });
});
