import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { getPrisma } from "../../lib/db/prisma";
import { recordLibraryDownload } from "../../lib/library/downloads";
import { libraryEngagement, recordReading } from "../../lib/library/engagement";

test("local engagement: retries, concurrency, versions, authorization and aggregates", {
  skip: process.env.LIBRARY_TEST_DATABASE !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/academia_local");
  const db = getPrisma();
  const sub = await db.academy_subcategories.findFirstOrThrow({
    where: { is_active: true, category: { is_active: true } },
  });
  const user = await db.users.findFirstOrThrow({ where: { active: 1 } });
  const versionId = randomUUID();
  const post = await db.pt_posts.create({
    data: {
      title: `engagement-test-${randomUUID()}`,
      active: 1,
      library_privacy: "public",
      library_cover_path: "test/cover.png",
      library_version_id: versionId,
    },
  });
  const start = {
    action: "start" as const,
    sessionId: randomUUID(),
    versionId,
  };
  try {
    await db.academy_library_subcategories.create({
      data: { post_id: post.id, subcategory_id: sub.id },
    });
    await db.academy_library_versions.create({
      data: {
        id: versionId,
        post_id: post.id,
        number: 1,
        bucket: "test",
        path: randomUUID(),
        name: "test.pdf",
        mime: "application/pdf",
        bytes: 100,
        checksum: "test",
        user_id: user.id,
        page_count: 2,
        status: "ready",
      },
    });
    await Promise.all([
      recordReading(post.id, user.id, start),
      recordReading(post.id, user.id, start),
    ]);
    assert.equal((await libraryEngagement(post.id)).views, 1);
    await assert.rejects(recordReading(post.id, user.id + 1000000, start));
    const age = async () =>
      db.academy_library_read_sessions.update({
        where: { id: start.sessionId },
        data: {
          created_at: new Date(Date.now() - 60_000),
          updated_at: new Date(Date.now() - 30_000),
        },
      });
    await age();
    const checkpoint = {
      action: "checkpoint" as const,
      sessionId: start.sessionId,
      sequence: 1,
      pages: { 1: 15000 },
    };
    await Promise.all([
      recordReading(post.id, user.id, checkpoint),
      recordReading(post.id, user.id, checkpoint),
    ]);
    let metrics = await libraryEngagement(post.id);
    assert.equal(metrics.readers, 1);
    assert.equal(metrics.completed, 0);
    assert.equal(
      (
        await db.academy_library_read_sessions.findUniqueOrThrow({
          where: { id: start.sessionId },
        })
      ).active_ms,
      15000,
    );
    await age();
    await recordReading(post.id, user.id, {
      ...checkpoint,
      sequence: 2,
      pages: { 1: 30000, 2: 15000 },
    });
    assert.equal((await libraryEngagement(post.id)).completed, 0);
    await age();
    await recordReading(post.id, user.id, {
      ...checkpoint,
      sequence: 3,
      pages: { 1: 30000, 2: 30000 },
    });
    assert.equal((await libraryEngagement(post.id)).completed, 1);
    await recordReading(post.id, user.id, checkpoint);
    assert.equal((await libraryEngagement(post.id)).completed, 1);
    const request = randomUUID();
    await Promise.all([
      recordLibraryDownload(post.id, versionId, user.id, request),
      recordLibraryDownload(post.id, versionId, user.id, request),
    ]);
    assert.equal((await libraryEngagement(post.id)).downloads, 1);
    await db.pt_posts.update({ where: { id: post.id }, data: { active: 0 } });
    await assert.rejects(
      recordReading(post.id, user.id, { ...checkpoint, sequence: 3 }),
    );
    await db.pt_posts.update({
      where: { id: post.id },
      data: { active: 1, library_version_id: null },
    });
    await assert.rejects(
      recordReading(post.id, user.id, { ...start, sessionId: randomUUID() }),
    );
    metrics = await libraryEngagement(post.id);
    assert.equal(metrics.views, 1);
    assert.equal(metrics.viewers, 1);
    assert.equal(metrics.comments, 0);
  } finally {
    await db.academy_library_downloads.deleteMany({
      where: { post_id: post.id },
    });
    await db.academy_library_read_sessions.deleteMany({
      where: { post_id: post.id },
    });
    await db.academy_library_versions.deleteMany({
      where: { post_id: post.id },
    });
    await db.academy_library_subcategories.deleteMany({
      where: { post_id: post.id },
    });
    await db.pt_posts.delete({ where: { id: post.id } });
    await db.$disconnect();
  }
});
