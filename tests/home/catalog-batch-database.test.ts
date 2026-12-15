import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Kysely, MysqlDialect, sql } from "kysely";
import { createPool } from "mysql2";
import { databaseConfig } from "../../lib/db/config";
import type { Database } from "../../lib/db/types";
import {
  getHomeCatalog,
  listHomeSubcategoryVideoRows,
} from "../../lib/home/catalog";

test("home batch: one query preserves per-folder limits, ordering, shared videos and public eligibility", {
  skip: process.env.HOME_CATALOG_TEST_DATABASE !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "mysql://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/academia_local");
  const queries: string[] = [];
  const db = new Kysely<Database>({
    dialect: new MysqlDialect({
      pool: createPool(databaseConfig(process.env.DATABASE_URL)),
    }),
    log(event) {
      if (event.level === "query") queries.push(event.query.sql);
    },
  });
  const shared = globalThis as typeof globalThis & {
    academiaDb?: Kysely<Database>;
  };
  const previous = shared.academiaDb;
  const rollback = new Error("Intentional fixture rollback");
  const slug = `home-batch-${randomUUID()}`;
  try {
    const engines = await sql<{ ENGINE: string }>`
      SELECT ENGINE FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN
      ('videos', 'academy_categories', 'academy_subcategories', 'academy_video_subcategories')
    `.execute(db);
    assert.equal(engines.rows.length, 4);
    assert.ok(engines.rows.every((row) => row.ENGINE === "InnoDB"));
    await assert.rejects(
      db.transaction().execute(async (trx) => {
        shared.academiaDb = trx;
        const now = new Date();
        const inserted = await trx
          .insertInto("academy_categories")
          .values({
            name: "Home batch fixture",
            slug,
            description: null,
            is_active: 1,
            sort_order: 0,
            created_at: now,
            updated_at: now,
          })
          .executeTakeFirstOrThrow();
        const categoryId = Number(inserted.insertId);
        const subcategoryIds: number[] = [];
        for (const name of ["first", "second", "empty"]) {
          const sub = await trx
            .insertInto("academy_subcategories")
            .values({
              category_id: categoryId,
              name,
              slug: name,
              description: null,
              is_active: 1,
              sort_order: 0,
              created_at: now,
              updated_at: now,
            })
            .executeTakeFirstOrThrow();
          subcategoryIds.push(Number(sub.insertId));
        }
        const videos = await trx
          .selectFrom("videos")
          .select("id")
          .orderBy("id")
          .limit(22)
          .execute();
        assert.equal(videos.length, 22);
        const ids = videos.map((video) => video.id);
        await trx
          .updateTable("videos")
          .set({
            privacy: 0,
            approved: 1,
            converted: 1,
            is_movie: 0,
            live_time: 0,
            upload_status: "ready",
            deleted_at: null,
            is_short: 0,
            time: 100,
          })
          .where("id", "in", ids)
          .execute();
        await trx
          .updateTable("videos")
          .set({ privacy: 1 })
          .where("id", "=", ids[14])
          .execute();
        await trx
          .updateTable("videos")
          .set({ privacy: 2 })
          .where("id", "=", ids[15])
          .execute();
        await trx
          .updateTable("videos")
          .set({ deleted_at: now })
          .where("id", "=", ids[16])
          .execute();
        await trx
          .updateTable("videos")
          .set({ upload_status: "processing" })
          .where("id", "=", ids[17])
          .execute();
        await trx
          .updateTable("videos")
          .set({ is_short: 1 })
          .where("id", "=", ids[18])
          .execute();
        await trx
          .updateTable("videos")
          .set({ approved: 0 })
          .where("id", "=", ids[19])
          .execute();
        await trx
          .updateTable("videos")
          .set({ converted: 2 })
          .where("id", "=", ids[20])
          .execute();
        await trx
          .updateTable("videos")
          .set({ live_time: 1 })
          .where("id", "=", ids[21])
          .execute();
        await trx
          .updateTable("videos")
          .set({ time: 200 })
          .where("id", "=", ids[1])
          .execute();
        await trx
          .insertInto("academy_video_subcategories")
          .values([
            ...ids.map((id) => ({
              video_id: id,
              subcategory_id: subcategoryIds[0],
              sort_order: id === ids[0] ? 0 : 1,
              created_at: now,
            })),
            {
              video_id: ids[0],
              subcategory_id: subcategoryIds[1],
              sort_order: 1,
              created_at: now,
            },
            {
              video_id: ids[13],
              subcategory_id: subcategoryIds[1],
              sort_order: 0,
              created_at: now,
            },
          ])
          .execute();

        queries.length = 0;
        assert.deepEqual(await listHomeSubcategoryVideoRows([]), []);
        assert.equal(queries.length, 0, "empty catalogs do not query videos");
        const rows = await listHomeSubcategoryVideoRows([
          ...subcategoryIds,
          subcategoryIds[0],
        ]);
        assert.equal(
          queries.length,
          1,
          "all folders use one round trip, even with repeated IDs",
        );
        assert.deepEqual(
          rows
            .filter((row) => row.subcategory_id === subcategoryIds[0])
            .map((row) => row.id),
          [ids[0], ids[1], ...ids.slice(6, 14).reverse()],
        );
        assert.deepEqual(
          rows
            .filter((row) => row.subcategory_id === subcategoryIds[1])
            .map((row) => row.id),
          [ids[13], ids[0]],
        );
        assert.equal(rows.length, 12);
        throw rollback;
      }),
      (error) => error === rollback,
    );
    assert.equal(
      (
        await db
          .selectFrom("academy_categories")
          .select("id")
          .where("slug", "=", slug)
          .execute()
      ).length,
      0,
    );
    shared.academiaDb = db;
    queries.length = 0;
    const vimeoToken = process.env.VIMEO_ACCESS_TOKEN;
    try {
      // Presentation metadata is outside the database contract under test.
      delete process.env.VIMEO_ACCESS_TOKEN;
      await getHomeCatalog();
      assert.ok(queries.length > 0);
      assert.ok(
        queries.every((query) => /^select\b/i.test(query.trim())),
        "opening the home never starts a write transaction or reconciles featured videos",
      );
    } finally {
      if (vimeoToken === undefined) delete process.env.VIMEO_ACCESS_TOKEN;
      else process.env.VIMEO_ACCESS_TOKEN = vimeoToken;
    }
  } finally {
    shared.academiaDb = previous;
    await db.destroy();
  }
});
