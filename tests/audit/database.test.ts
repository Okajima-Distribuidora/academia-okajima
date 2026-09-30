import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { auditVideoChange, videoSnapshot } from "../../lib/audit/content";
import { auditVimeoChange } from "../../lib/audit/vimeo";
import { getDb } from "../../lib/db";
import { getPrisma } from "../../lib/db/prisma";
import { libraryCommand } from "../../lib/library/server";
import {
  createVideoUploadRecord,
  markVideoUploadRemoved,
  transitionVideoUploadStatus,
  updateVideoUploadDetails,
} from "../../lib/studio/uploads/records";

test("unified audit: identities, actors, atomic rollback, retries, concurrency and external failures", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  assert.ok(
    ["localhost", "127.0.0.1"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    ),
  );
  const db = getDb();
  const prisma = getPrisma();
  let videoId: number | undefined;
  let fileId: number | undefined;
  const actorId = 1;
  const vimeoVideoId = "999999999";
  try {
    videoId = await createVideoUploadRecord({
      userId: actorId,
      title: "audit-fixture",
      size: 100,
      vimeoVideoId,
    });
    const video = await db
      .selectFrom("videos")
      .select(["video_id"])
      .where("id", "=", videoId)
      .executeTakeFirstOrThrow();
    const identity = {
      databaseVideoId: videoId,
      userId: actorId,
      vimeoVideoId,
    };
    const edit = {
      ...identity,
      title: "audit-edited",
      description: "description",
      subcategoryIds: [],
    };
    await Promise.all([
      updateVideoUploadDetails(edit),
      updateVideoUploadDetails(edit),
    ]);
    await Promise.all([
      transitionVideoUploadStatus({
        ...identity,
        from: ["uploading"],
        to: "processing",
      }),
      transitionVideoUploadStatus({
        ...identity,
        from: ["uploading"],
        to: "processing",
      }),
    ]);
    let events = await prisma.academy_content_events.findMany({
      where: { content_type: "video", content_id: videoId },
    });
    assert.equal(events.filter((e) => e.action === "create").length, 1);
    assert.equal(events.filter((e) => e.action === "details").length, 1);
    assert.equal(events.filter((e) => e.action === "upload-status").length, 1);
    assert.equal(events.find((e) => e.action === "details")?.actor_id, actorId);
    assert.equal(
      events.find((e) => e.action === "upload-status")?.actor_id,
      null,
    );
    await assert.rejects(
      db.transaction().execute(async (tx) => {
        const before = await videoSnapshot(tx, videoId!);
        await tx
          .updateTable("videos")
          .set({ title: "must-rollback" })
          .where("id", "=", videoId!)
          .execute();
        await auditVideoChange(tx, videoId!, actorId, "details", before);
        throw new Error("rollback");
      }),
    );
    assert.equal(
      (
        await db
          .selectFrom("videos")
          .select("title")
          .where("id", "=", videoId)
          .executeTakeFirstOrThrow()
      ).title,
      "audit-edited",
    );
    assert.equal(
      await prisma.academy_content_events.count({
        where: { content_type: "video", content_id: videoId },
      }),
      events.length,
    );
    // A rejected audit insert must roll back the content write too.
    await assert.rejects(
      db.transaction().execute(async (tx) => {
        const before = await videoSnapshot(tx, videoId!);
        await tx
          .updateTable("videos")
          .set({ title: "audit-insert-failure" })
          .where("id", "=", videoId!)
          .execute();
        await auditVideoChange(tx, videoId!, 0, "details", before);
      }),
    );
    assert.equal(
      (
        await db
          .selectFrom("videos")
          .select("title")
          .where("id", "=", videoId)
          .executeTakeFirstOrThrow()
      ).title,
      "audit-edited",
    );
    await assert.rejects(
      auditVimeoChange(video.video_id, actorId, "cover-upload", async () => {
        throw new Error("remote failure");
      }),
    );
    await auditVimeoChange(
      video.video_id,
      actorId,
      "cover-select",
      async () => true,
    );
    events = await prisma.academy_content_events.findMany({
      where: { content_type: "video", content_id: videoId },
    });
    assert.equal(events.filter((e) => e.action === "cover-upload").length, 0);
    assert.equal(
      events.filter((e) => e.action === "cover-upload:failed").length,
      1,
    );
    assert.equal(events.filter((e) => e.action === "cover-select").length, 1);
    await markVideoUploadRemoved({
      ...identity,
      previousStatus: "processing",
      actorId,
    });
    await markVideoUploadRemoved({
      ...identity,
      previousStatus: "processing",
      actorId,
    });
    assert.equal(
      await prisma.academy_content_events.count({
        where: {
          content_type: "video",
          content_id: videoId,
          action: "cancelled",
        },
      }),
      1,
    );

    fileId = (
      await libraryCommand({ action: "create", title: "audit-file" }, actorId)
    ).id!;
    const save = {
      action: "save" as const,
      id: fileId,
      title: "audit-file-edited",
      description: "new",
      tags: "",
      subcategoryIds: [],
    };
    await Promise.all([
      libraryCommand(save, actorId),
      libraryCommand(save, actorId),
    ]);
    await assert.rejects(
      libraryCommand({ ...save, title: "must-rollback-file" }, 0),
    );
    assert.equal(
      (await prisma.pt_posts.findUniqueOrThrow({ where: { id: fileId } }))
        .title,
      save.title,
    );
    const deletion = {
      action: "delete" as const,
      id: fileId,
      requestId: randomUUID(),
    };
    await Promise.all([
      libraryCommand(deletion, actorId),
      libraryCommand(deletion, actorId),
    ]);
    const fileEvents = await prisma.academy_content_events.findMany({
      where: { content_type: "file", content_id: fileId },
    });
    assert.equal(fileEvents.filter((e) => e.action === "create").length, 1);
    assert.equal(fileEvents.filter((e) => e.action === "save").length, 1);
    assert.equal(fileEvents.filter((e) => e.action === "delete").length, 1);
    assert.ok(
      fileEvents.every((e) => e.actor_id === actorId && e.source === "studio"),
    );
    await assert.rejects(libraryCommand(save, actorId));
    assert.equal(
      await prisma.academy_content_events.count({
        where: { content_type: "file", content_id: fileId },
      }),
      fileEvents.length,
    );
    assert.ok(fileEvents.every((e) => e.created_at instanceof Date));
  } finally {
    if (videoId) {
      await prisma.academy_content_events.deleteMany({
        where: { content_type: "video", content_id: videoId },
      });
      await db
        .deleteFrom("academy_video_subcategories")
        .where("video_id", "=", videoId)
        .execute();
      await db.deleteFrom("videos").where("id", "=", videoId).execute();
    }
    if (fileId) {
      await prisma.academy_content_events.deleteMany({
        where: { content_type: "file", content_id: fileId },
      });
      await prisma.academy_library_events.deleteMany({
        where: { post_id: fileId },
      });
      await prisma.academy_library_subcategories.deleteMany({
        where: { post_id: fileId },
      });
      await prisma.pt_posts.delete({ where: { id: fileId } });
    }
    await prisma.$disconnect();
    await db.destroy();
  }
});
