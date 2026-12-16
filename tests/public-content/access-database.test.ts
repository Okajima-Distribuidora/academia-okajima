import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { getDb } from "../../lib/db";
import { getPrisma } from "../../lib/db/prisma";
import { listComplementaryMaterials } from "../../lib/library/complementary-materials";
import { publicContentId } from "../../lib/public-content/contracts";
import {
  contentHref,
  getPublicContent,
  publicAccessSetting,
  setPublicAccess,
} from "../../lib/public-content/server";
import { checkPublicContentBrowser } from "./browser-check";

test("public routes accept only positive safe content identifiers", () => {
  for (const value of [
    "0",
    "-1",
    "1e2",
    "1.2",
    " 1",
    "9007199254740992",
    "abc",
  ])
    assert.equal(publicContentId(value), null);
  assert.equal(publicContentId("123"), 123);
});

test("public access requires opt-in and publication, supports revocation and serializes retries", {
  skip: process.env.PUBLIC_CONTENT_TEST_DATABASE !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(
    ["localhost", "127.0.0.1"].includes(url.hostname) &&
      url.pathname === "/academia_local",
  );
  const db = getPrisma();
  const httpBase = process.env.PUBLIC_CONTENT_TEST_URL;
  if (httpBase) assert.equal(httpBase, "http://localhost:3344");
  async function checkHttp(
    kind: "video" | "arquivo",
    id: number,
    enabled: boolean,
  ) {
    if (!httpBase) return;
    const href = await contentHref(kind, id);
    assert.ok(href);
    const response = await fetch(`${httpBase}${href}`, {
      redirect: "manual",
    });
    assert.ok(
      enabled ? response.status === 200 : [200, 404].includes(response.status),
    );
    assert.equal(response.headers.get("location"), null);
    const html = await response.text();
    if (enabled) {
      assert.ok(
        html.includes(
          kind === "video" ? "player.vimeo.com/video/123456789" : "Public PDF",
        ),
      );
      assert.ok(!html.includes('data-slot="sidebar"'));
      assert.ok(!html.includes('aria-label="Ações do vídeo"'));
      assert.ok(!html.includes('href="/biblioteca"'));
      if (kind === "video") {
        assert.ok(html.includes("Public related"));
        assert.ok(!html.includes("Members only related"));
      }
      const legacy = await fetch(`${httpBase}/publico/${kind}/${id}`, {
        redirect: "manual",
      });
      assert.equal(legacy.status, 307);
      assert.equal(legacy.headers.get("location"), href);
    } else
      assert.ok(
        !html.includes('src="https://player.vimeo.com/video/123456789'),
      );
    if (!enabled && kind === "arquivo") {
      const asset = await fetch(`${httpBase}/publico/arquivo/${id}/acesso`, {
        redirect: "manual",
      });
      assert.equal(asset.status, 404);
      assert.equal(asset.headers.get("cache-control"), "private, no-store");
      const direct = await fetch(`${httpBase}/api/library/${id}/access`, {
        redirect: "manual",
      });
      assert.equal(direct.status, 404);
    }
  }
  const key = randomUUID();
  const category = await db.academy_categories.create({
    data: { name: key, slug: key },
  });
  let videoId = 0;
  let fileId = 0;
  const relatedVideoIds: number[] = [];
  try {
    const sub = await db.academy_subcategories.create({
      data: { category_id: category.id, name: key, slug: key },
    });
    const video = await db.videos.create({
      data: {
        title: "Public test",
        video_id: key.slice(0, 12),
        vimeo: "123456789",
        privacy: 0,
        upload_status: "ready",
        approved: 1,
        subcategories: { create: { subcategory_id: sub.id } },
      },
    });
    videoId = video.id;
    for (const [title, vimeo, public_access] of [
      ["Members only related", "123456780", false],
      ["Public related", "123456781", true],
    ] as const) {
      const related = await db.videos.create({
        data: {
          title,
          video_id: randomUUID().slice(0, 12),
          vimeo,
          public_access,
          privacy: 0,
          approved: 1,
          upload_status: "ready",
          subcategories: { create: { subcategory_id: sub.id } },
        },
      });
      relatedVideoIds.push(related.id);
    }
    const file = await db.pt_posts.create({
      data: { title: "Public PDF", active: 1, library_privacy: "public" },
    });
    fileId = file.id;
    if (httpBase) {
      const catalog = await fetch(`${httpBase}/biblioteca`, {
        redirect: "manual",
      });
      assert.ok([200, 303, 307].includes(catalog.status));
      assert.ok(
        catalog.headers.get("location")?.includes("/login") ||
          (await catalog.text()).includes("/login"),
      );
      for (const path of [
        "/api/home/video-comment",
        "/api/home/video-reaction",
        `/api/library/${fileId}/comments`,
      ]) {
        const denied = await fetch(`${httpBase}${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        assert.ok([400, 401, 403].includes(denied.status));
      }
    }
    await db.academy_library_subcategories.create({
      data: { post_id: fileId, subcategory_id: sub.id },
    });
    const version = await db.academy_library_versions.create({
      data: {
        id: key,
        post_id: fileId,
        number: 1,
        bucket: "fixture",
        path: key,
        name: "test.pdf",
        mime: "application/pdf",
        bytes: 100,
        checksum: "fixture",
        user_id: 1,
      },
    });
    await db.pt_posts.update({
      where: { id: fileId },
      data: { library_version_id: version.id },
    });
    for (const [kind, id, type] of [
      ["video", videoId, "video"],
      ["arquivo", fileId, "file"],
    ] as const) {
      assert.equal(await publicAccessSetting(kind, id), false);
      assert.equal(await getPublicContent(kind, id), null);
      await checkHttp(kind, id, false);
      // An audit write failure must roll back the access change as well.
      await assert.rejects(
        setPublicAccess(kind, id, true, Number.MAX_SAFE_INTEGER),
      );
      assert.equal(await publicAccessSetting(kind, id), false);
      await Promise.all([
        setPublicAccess(kind, id, true, 1),
        setPublicAccess(kind, id, true, 1),
      ]);
      assert.ok(await getPublicContent(kind, id));
      await checkHttp(kind, id, true);
      assert.equal(
        await db.academy_content_events.count({
          where: {
            content_type: type,
            content_id: id,
            action: "public-access",
          },
        }),
        1,
      );
      const before =
        kind === "video"
          ? (await db.videos.findUniqueOrThrow({ where: { id } }))
              .public_access_updated_at
          : (await db.pt_posts.findUniqueOrThrow({ where: { id } }))
              .public_access_updated_at;
      await setPublicAccess(kind, id, true, 1);
      const after =
        kind === "video"
          ? (await db.videos.findUniqueOrThrow({ where: { id } }))
              .public_access_updated_at
          : (await db.pt_posts.findUniqueOrThrow({ where: { id } }))
              .public_access_updated_at;
      assert.equal(before?.getTime(), after?.getTime());
      await setPublicAccess(kind, id, false, 1);
      assert.equal(await getPublicContent(kind, id), null);
      await checkHttp(kind, id, false);
      assert.equal(
        await db.academy_content_events.count({
          where: {
            content_type: type,
            content_id: id,
            action: "public-access",
          },
        }),
        2,
      );
      await setPublicAccess(kind, id, true, 1);
    }
    assert.deepEqual(
      (
        await listComplementaryMaterials({
          categoryIds: [category.id],
          publicOnly: true,
        })
      ).map((item) => item.id),
      [fileId],
    );
    await setPublicAccess("arquivo", fileId, false, 1);
    assert.deepEqual(
      await listComplementaryMaterials({
        categoryIds: [category.id],
        publicOnly: true,
      }),
      [],
    );
    await setPublicAccess("arquivo", fileId, true, 1);
    if (httpBase && process.env.PUBLIC_CONTENT_TEST_BROWSER === "1")
      await checkPublicContentBrowser(
        httpBase,
        videoId,
        fileId,
        video.video_id,
      );
    await db.videos.update({ where: { id: videoId }, data: { privacy: 1 } });
    assert.equal(await getPublicContent("video", videoId), null);
    await assert.rejects(
      setPublicAccess("video", videoId, true, 1),
      /Publique/,
    );
    await db.videos.update({
      where: { id: videoId },
      data: { privacy: 0, upload_status: "processing" },
    });
    assert.equal(await getPublicContent("video", videoId), null);
    await db.videos.update({
      where: { id: videoId },
      data: { upload_status: "ready" },
    });
    for (const privacy of ["private", "unlisted"] as const) {
      await db.pt_posts.update({
        where: { id: fileId },
        data: { library_privacy: privacy },
      });
      assert.equal(await getPublicContent("arquivo", fileId), null);
      await assert.rejects(
        setPublicAccess("arquivo", fileId, true, 1),
        /Publique/,
      );
    }
    await db.pt_posts.update({
      where: { id: fileId },
      data: { library_privacy: "public", library_archived_at: new Date() },
    });
    assert.equal(await getPublicContent("arquivo", fileId), null);
    await db.pt_posts.update({
      where: { id: fileId },
      data: { library_archived_at: null },
    });
    await db.academy_categories.update({
      where: { id: category.id },
      data: { is_active: false },
    });
    assert.equal(await getPublicContent("video", videoId), null);
    assert.equal(await getPublicContent("arquivo", fileId), null);
    await db.academy_categories.update({
      where: { id: category.id },
      data: { is_active: true },
    });
    await db.academy_library_versions.update({
      where: { id: key },
      data: { status: "removed" },
    });
    assert.equal(await getPublicContent("arquivo", fileId), null);
    await db.videos.update({
      where: { id: videoId },
      data: { deleted_at: new Date() },
    });
    assert.equal(await getPublicContent("video", videoId), null);
    await assert.rejects(
      setPublicAccess("video", videoId, false, 1),
      /não encontrado/,
    );
    await assert.rejects(
      setPublicAccess("video", videoId, "true" as unknown as boolean, 1),
      /inválido/,
    );
  } finally {
    await db.academy_content_events.deleteMany({
      where: {
        OR: [
          { content_type: "video", content_id: videoId },
          { content_type: "file", content_id: fileId },
        ],
      },
    });
    await db.academy_video_subcategories.deleteMany({
      where: { video_id: { in: [videoId, ...relatedVideoIds] } },
    });
    await db.academy_library_subcategories.deleteMany({
      where: { post_id: fileId },
    });
    await db.academy_library_versions.deleteMany({
      where: { post_id: fileId },
    });
    if (videoId) await db.videos.delete({ where: { id: videoId } });
    await db.videos.deleteMany({ where: { id: { in: relatedVideoIds } } });
    if (fileId) await db.pt_posts.delete({ where: { id: fileId } });
    await db.academy_subcategories.deleteMany({
      where: { category_id: category.id },
    });
    await db.academy_categories.delete({ where: { id: category.id } });
    await db.$disconnect();
    await getDb().destroy();
  }
});
