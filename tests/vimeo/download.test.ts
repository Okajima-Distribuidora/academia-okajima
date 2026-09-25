import assert from "node:assert/strict";
import test from "node:test";
import { getVimeoDownload } from "../../lib/vimeo/download";

test("Vimeo downloads use fresh authorized links and choose largest MP4", async (t) => {
  const previous = process.env.VIMEO_ACCESS_TOKEN;
  process.env.VIMEO_ACCESS_TOKEN = "test-only";
  t.after(() => {
    if (previous === undefined) delete process.env.VIMEO_ACCESS_TOKEN;
    else process.env.VIMEO_ACCESS_TOKEN = previous;
  });
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: unknown, options: RequestInit) => {
      assert.equal(options.cache, "no-store");
      assert.equal(
        (options.headers as Record<string, string>).Authorization,
        "Bearer test-only",
      );
      return Response.json({
        download: [
          {
            link: "https://vimeo.com/low",
            type: "video/mp4",
            width: 640,
            height: 360,
          },
          {
            link: "https://vimeo.com/high",
            type: "video/mp4",
            width: 1920,
            height: 1080,
          },
          {
            link: "https://vimeo.com/hls",
            type: "application/x-mpegURL",
            width: 3840,
            height: 2160,
          },
        ],
      });
    },
  );
  assert.equal(
    (await getVimeoDownload("1226722454"))?.link,
    "https://vimeo.com/high",
  );
});

test("missing download files do not fall back to playback URLs", async (t) => {
  const previous = process.env.VIMEO_ACCESS_TOKEN;
  process.env.VIMEO_ACCESS_TOKEN = "test-only";
  t.after(() => {
    if (previous === undefined) delete process.env.VIMEO_ACCESS_TOKEN;
    else process.env.VIMEO_ACCESS_TOKEN = previous;
  });
  t.mock.method(globalThis, "fetch", async () => Response.json({}));
  assert.equal(await getVimeoDownload("1226722454"), null);
  await assert.rejects(getVimeoDownload("invalid"));
});
