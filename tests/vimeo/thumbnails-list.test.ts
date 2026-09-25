import assert from "node:assert/strict";
import test from "node:test";
import {
  getVimeoVideoPresentation,
  listVimeoVideoThumbnails,
} from "../../lib/vimeo/videos";

test("strict listing fails closed when Vimeo cannot confirm the count", async (t) => {
  const previous = process.env.VIMEO_ACCESS_TOKEN;
  process.env.VIMEO_ACCESS_TOKEN = "test-only";
  t.after(() => {
    if (previous === undefined) delete process.env.VIMEO_ACCESS_TOKEN;
    else process.env.VIMEO_ACCESS_TOKEN = previous;
  });
  t.mock.method(console, "error", () => {});
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  await assert.rejects(listVimeoVideoThumbnails("1226722454", true));
  assert.deepEqual(await listVimeoVideoThumbnails("1226722454"), []);
});

test("presentation cache revalidates in five minutes and is tagged per video", async (t) => {
  const previous = process.env.VIMEO_ACCESS_TOKEN;
  process.env.VIMEO_ACCESS_TOKEN = "test-only";
  t.after(() => {
    if (previous === undefined) delete process.env.VIMEO_ACCESS_TOKEN;
    else process.env.VIMEO_ACCESS_TOKEN = previous;
  });
  t.mock.method(
    globalThis,
    "fetch",
    async (
      _input: string,
      options: RequestInit & { next: { revalidate: number; tags: string[] } },
    ) => {
      assert.equal(options.next.revalidate, 300);
      assert.deepEqual(options.next.tags, ["vimeo-video:1226722454"]);
      return Response.json({
        name: "Video",
        duration: 10,
        pictures: {
          sizes: [
            {
              width: 640,
              height: 360,
              link: "https://i.vimeocdn.com/video/current.jpg",
            },
          ],
        },
      });
    },
  );
  assert.equal(
    (await getVimeoVideoPresentation("1226722454"))?.thumbnailUrl,
    "https://i.vimeocdn.com/video/current.jpg",
  );
});

test("lists all Vimeo thumbnails without cache and preserves the active flag", async (t) => {
  const previous = process.env.VIMEO_ACCESS_TOKEN;
  process.env.VIMEO_ACCESS_TOKEN = "test-only";
  t.after(() => {
    if (previous === undefined) delete process.env.VIMEO_ACCESS_TOKEN;
    else process.env.VIMEO_ACCESS_TOKEN = previous;
  });
  const calls: number[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (input: string, options: RequestInit) => {
      assert.equal(options.cache, "no-store");
      const page = Number(new URL(input).searchParams.get("page"));
      calls.push(page);
      return Response.json({
        data: Array.from({ length: page === 1 ? 100 : 3 }, (_, index) => ({
          uri: `/videos/1226722454/pictures/${page}-${index}`,
          active: page === 2 && index === 1,
          type: "custom",
          sizes: [
            {
              width: 640,
              height: 360,
              link: `https://i.vimeocdn.com/video/${page}-${index}.jpg`,
            },
          ],
        })),
      });
    },
  );
  const thumbnails = await listVimeoVideoThumbnails("1226722454");
  assert.equal(thumbnails.length, 103);
  assert.deepEqual(calls, [1, 2]);
  assert.equal(thumbnails.filter((item) => item.active).length, 1);
  assert.equal(
    thumbnails.find((item) => item.active)?.uri,
    "/videos/1226722454/pictures/2-1",
  );
});
