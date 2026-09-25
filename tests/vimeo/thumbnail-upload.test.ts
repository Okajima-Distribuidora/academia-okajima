import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import {
  THUMBNAIL_MAX_BYTES,
  thumbnailFileError,
} from "../../lib/studio/content/thumbnail-upload";
import { uploadVimeoThumbnail } from "../../lib/vimeo/thumbnail-upload";

test("thumbnail validates format, empty files and local size limit", () => {
  assert.equal(thumbnailFileError({ type: "image/png", size: 20 }), null);
  assert.ok(thumbnailFileError({ type: "image/svg+xml", size: 20 }));
  assert.ok(thumbnailFileError({ type: "image/png", size: 0 }));
  assert.ok(
    thumbnailFileError({ type: "image/png", size: THUMBNAIL_MAX_BYTES + 1 }),
  );
});

test("uploads bytes before activating and never sends API token to upload host", async (t) => {
  const previous = process.env.VIMEO_ACCESS_TOKEN;
  process.env.VIMEO_ACCESS_TOKEN = "test-only";
  t.after(() => {
    if (previous === undefined) delete process.env.VIMEO_ACCESS_TOKEN;
    else process.env.VIMEO_ACCESS_TOKEN = previous;
  });
  const calls: string[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string | URL, options: RequestInit) => {
      calls.push(options.method!);
      if (options.method === "POST") {
        assert.deepEqual(JSON.parse(String(options.body)), { active: false });
        return Response.json({
          uri: "/videos/1226722454/pictures/123",
          link: "https://upload.vimeo.com/test",
        });
      }
      if (options.method === "PUT") {
        assert.equal(String(url), "https://upload.vimeo.com/test");
        assert.equal(new Headers(options.headers).has("Authorization"), false);
        assert.ok(options.body instanceof Uint8Array);
        return new Response(null, { status: 200 });
      }
      assert.equal(options.method, "PATCH");
      assert.deepEqual(JSON.parse(String(options.body)), { active: true });
      return Response.json({ active: true });
    },
  );
  const bytes = await sharp({
    create: { width: 16, height: 9, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  await uploadVimeoThumbnail(
    "1226722454",
    new File([new Uint8Array(bytes)], "image.png", { type: "image/png" }),
  );
  assert.deepEqual(calls, ["POST", "PUT", "PATCH"]);
});

test("failed upload does not activate and cleans up only the new picture", async (t) => {
  const previous = process.env.VIMEO_ACCESS_TOKEN;
  process.env.VIMEO_ACCESS_TOKEN = "test-only";
  t.after(() => {
    if (previous === undefined) delete process.env.VIMEO_ACCESS_TOKEN;
    else process.env.VIMEO_ACCESS_TOKEN = previous;
  });
  const calls: string[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: unknown, options: RequestInit) => {
      calls.push(options.method!);
      if (options.method === "POST")
        return Response.json({
          uri: "/videos/1226722454/pictures/456",
          link: "https://upload.vimeo.com/test",
        });
      return new Response(null, {
        status: options.method === "PUT" ? 500 : 204,
      });
    },
  );
  const bytes = await sharp({
    create: { width: 16, height: 9, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  await assert.rejects(
    uploadVimeoThumbnail(
      "1226722454",
      new File([new Uint8Array(bytes)], "image.png", { type: "image/png" }),
    ),
    /miniatura atual foi mantida/,
  );
  assert.deepEqual(calls, ["POST", "PUT", "DELETE"]);
});

test("invalid image bytes never reach Vimeo", async (t) => {
  const previous = process.env.VIMEO_ACCESS_TOKEN;
  process.env.VIMEO_ACCESS_TOKEN = "test-only";
  t.after(() => {
    if (previous === undefined) delete process.env.VIMEO_ACCESS_TOKEN;
    else process.env.VIMEO_ACCESS_TOKEN = previous;
  });
  const request = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Unexpected request");
  });
  await assert.rejects(
    uploadVimeoThumbnail(
      "1226722454",
      new File(["invalid"], "image.png", { type: "image/png" }),
    ),
    /Imagem inválida/,
  );
  assert.equal(request.mock.callCount(), 0);
});
