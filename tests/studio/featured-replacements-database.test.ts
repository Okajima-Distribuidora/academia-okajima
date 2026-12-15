import assert from "node:assert/strict";
import test from "node:test";
import { getDb } from "../../lib/db";
import {
  lockFeaturedSelection,
  reconcileFeaturedSelection,
  synchronizeFeaturedSelection,
} from "../../lib/studio/featured/replacements";

test("local database persists reordering and restores the reserved position atomically", async () => {
  const url = new URL(process.env.DATABASE_URL ?? "mysql://invalid");
  assert.ok(
    ["127.0.0.1", "localhost"].includes(url.hostname) &&
      url.pathname === "/academia_local",
    "This rollback test is local-only",
  );
  const db = getDb();
  await synchronizeFeaturedSelection();
  const rollback = new Error("Intentional test rollback");
  const fields = [
    "id",
    "privacy",
    "featured",
    "featured_substitute_id",
    "featured_reserved_position",
    "featured_reserved_at",
  ] as const;
  const before = await db
    .selectFrom("videos")
    .select(fields)
    .orderBy("id")
    .execute();
  try {
    await assert.rejects(
      db.transaction().execute(async (trx) => {
        await lockFeaturedSelection(trx);
        await reconcileFeaturedSelection(trx);
        const initial = await trx
          .selectFrom("videos")
          .select(["id", "featured"])
          .where("privacy", "=", 0)
          .where("featured", ">", 0)
          .orderBy("featured")
          .execute();
        assert.ok(initial.length >= 2);
        const reserved = await trx
          .selectFrom("videos")
          .select("featured_substitute_id")
          .where("featured_substitute_id", "is not", null)
          .execute();
        const substitutes = new Set(
          reserved.map((video) => video.featured_substitute_id),
        );
        const original = initial.find(
          (video) => video.featured > 1 && !substitutes.has(video.id),
        );
        assert.ok(
          original,
          "Local fixture needs an original after the first slot",
        );
        const originalPosition = original.featured;
        await trx
          .updateTable("videos")
          .set({ privacy: 1 })
          .where("id", "=", original.id)
          .execute();
        await reconcileFeaturedSelection(trx);
        const reservation = await trx
          .selectFrom("videos")
          .select(fields)
          .where("id", "=", original.id)
          .executeTakeFirstOrThrow();
        assert.equal(reservation.featured_reserved_position, originalPosition);
        assert.ok(reservation.featured_substitute_id);
        const publicOrder = await trx
          .selectFrom("videos")
          .select("id")
          .where("privacy", "=", 0)
          .where("featured", ">", 0)
          .orderBy("featured")
          .execute();
        const ids = [
          reservation.featured_substitute_id!,
          ...publicOrder
            .map((video) => video.id)
            .filter((id) => id !== reservation.featured_substitute_id),
        ];
        await reconcileFeaturedSelection(
          trx,
          ids,
          publicOrder.map((video) => video.id).join(","),
        );
        await assert.rejects(reconcileFeaturedSelection(trx, ids, "outdated"));
        const moved = await trx
          .selectFrom("videos")
          .select([
            "featured",
            "featured_reserved_position",
            "featured_substitute_id",
          ])
          .where("id", "=", original.id)
          .executeTakeFirstOrThrow();
        assert.equal(moved.featured_reserved_position, originalPosition);
        assert.equal(
          moved.featured_substitute_id,
          reservation.featured_substitute_id,
        );
        await trx
          .updateTable("videos")
          .set({ privacy: 0 })
          .where("id", "=", original.id)
          .execute();
        await reconcileFeaturedSelection(trx);
        const restored = await trx
          .selectFrom("videos")
          .select(fields)
          .where("id", "=", original.id)
          .executeTakeFirstOrThrow();
        assert.equal(restored.featured, originalPosition);
        assert.equal(restored.featured_reserved_position, null);
        assert.equal(restored.featured_substitute_id, null);
        const after = await trx
          .selectFrom("videos")
          .select("id")
          .where("privacy", "=", 0)
          .where("featured", ">", 0)
          .orderBy("featured")
          .execute();
        assert.deepEqual(
          after.map((video) => video.id),
          initial.map((video) => video.id),
        );
        throw rollback;
      }),
      (error) => error === rollback,
    );
    assert.deepEqual(
      await db.selectFrom("videos").select(fields).orderBy("id").execute(),
      before,
    );
  } finally {
    await db.destroy();
  }
});
