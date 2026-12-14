import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Kysely, MysqlDialect, sql } from "kysely";
import { createPool } from "mysql2";
import { databaseConfig } from "../../lib/db/config";
import type { Database } from "../../lib/db/types";
import {
  reorderStudioSubcategoryVideos,
  saveStudioCategoryVideoLayout,
} from "../../lib/studio/categories/order";

test("subcategory order: migration, persistence, retry, isolation, conflicts and rollback", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(
    ["localhost", "127.0.0.1"].includes(url.hostname),
    "Local database only",
  );
  const db = new Kysely<Database>({
    dialect: new MysqlDialect({
      pool: createPool({
        ...databaseConfig(process.env.DATABASE_URL),
        connectionLimit: 1,
      }),
    }),
  });
  try {
    await sql`CREATE TEMPORARY TABLE config (id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(64), value VARCHAR(64)) ENGINE=InnoDB`.execute(
      db,
    );
    await sql`INSERT INTO config (name,value) VALUES ('home_featured_write_lock','1')`.execute(
      db,
    );
    await sql`CREATE TEMPORARY TABLE academy_categories (id INT PRIMARY KEY, is_active INT DEFAULT 1) ENGINE=InnoDB`.execute(
      db,
    );
    await sql`INSERT INTO academy_categories (id) VALUES (3),(4)`.execute(db);
    // TEMPORARY tables shadow actual data on this exclusive connection.
    await sql`CREATE TEMPORARY TABLE academy_subcategories (id INT PRIMARY KEY, category_id INT, is_active INT DEFAULT 1, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`.execute(
      db,
    );
    await sql`INSERT INTO academy_subcategories (id,category_id) VALUES (1,3),(2,3),(3,4)`.execute(
      db,
    );
    await sql`CREATE TEMPORARY TABLE academy_video_subcategories (video_id INT, subcategory_id INT, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(video_id,subcategory_id)) ENGINE=InnoDB`.execute(
      db,
    );
    await sql`INSERT INTO academy_video_subcategories (video_id,subcategory_id) VALUES (10,1),(11,1),(12,1),(13,1),(10,2),(20,3),(14,1)`.execute(
      db,
    );
    await sql`CREATE TEMPORARY TABLE videos (id INT PRIMARY KEY, time INT, is_short INT NOT NULL DEFAULT 0, deleted_at DATETIME NULL, upload_status VARCHAR(20) DEFAULT 'ready') ENGINE=InnoDB`.execute(
      db,
    );
    await sql`INSERT INTO videos(id,time,is_short) VALUES (10,300,0),(11,200,0),(12,100,0),(13,400,1),(14,500,0),(20,100,0)`.execute(
      db,
    );
    await sql`ALTER TABLE videos ADD privacy INT DEFAULT 1, ADD converted INT DEFAULT 1, ADD is_movie INT DEFAULT 0, ADD live_time INT DEFAULT 0`.execute(
      db,
    );
    await sql`UPDATE videos SET deleted_at=NOW() WHERE id=14`.execute(db);
    await sql`CREATE TEMPORARY TABLE academy_content_events (id VARCHAR(36) PRIMARY KEY, content_type VARCHAR(8), content_id INT, action VARCHAR(64), actor_id INT, source VARCHAR(16), metadata JSON, created_at DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`.execute(
      db,
    );
    const migration = await readFile(
      "prisma/migrations/20261211000000_video_subcategory_order/migration.sql",
      "utf8",
    );
    const createdAt = await db
      .selectFrom("academy_video_subcategories")
      .select(["video_id", "subcategory_id", "created_at"])
      .execute();
    await sql.raw(migration).execute(db);
    const rows = () =>
      db
        .selectFrom("academy_video_subcategories")
        .selectAll()
        .orderBy("subcategory_id")
        .orderBy("sort_order")
        .orderBy("video_id")
        .execute();
    const events = () =>
      db.selectFrom("academy_content_events").selectAll().execute();
    assert.ok((await rows()).every((row) => row.sort_order === 2147483647));
    assert.deepEqual(
      await db
        .selectFrom("academy_video_subcategories")
        .select(["video_id", "subcategory_id", "created_at"])
        .execute(),
      createdAt,
    );
    const input = {
      subcategoryId: 1,
      type: "videos" as const,
      expectedIds: [10, 11, 12],
      videoIds: [11, 10, 12],
    };
    assert.deepEqual(await reorderStudioSubcategoryVideos(3, input, 7, db), {
      changed: true,
    });
    assert.deepEqual(
      (await rows())
        .filter(
          (row) => row.subcategory_id === 1 && row.sort_order < 2147483647,
        )
        .map((row) => row.video_id),
      [11, 10, 12],
    );
    assert.equal(
      (await rows()).find((row) => row.video_id === 13)?.sort_order,
      2147483647,
      "Shorts unaffected",
    );
    assert.equal(
      (await rows()).find((row) => row.subcategory_id === 2)?.sort_order,
      2147483647,
      "Other links unaffected",
    );
    assert.equal(
      (await rows()).find((row) => row.video_id === 14)?.sort_order,
      2147483647,
      "Deleted video unaffected",
    );
    assert.equal((await events()).length, 2);
    assert.deepEqual(await reorderStudioSubcategoryVideos(3, input, 7, db), {
      changed: false,
    });
    assert.equal((await events()).length, 2, "Retry does not duplicate events");
    await assert.rejects(
      reorderStudioSubcategoryVideos(
        3,
        { ...input, videoIds: [12, 11, 10] },
        7,
        db,
      ),
      /outra pessoa/,
    );
    await assert.rejects(
      reorderStudioSubcategoryVideos(4, input, 7, db),
      /categoria/,
    );
    await assert.rejects(
      reorderStudioSubcategoryVideos(
        3,
        { ...input, videoIds: [11, 11, 12] },
        7,
        db,
      ),
      /inválida/,
    );
    await assert.rejects(
      reorderStudioSubcategoryVideos(
        3,
        { ...input, expectedIds: [10, 11, 20], videoIds: [20, 11, 10] },
        7,
        db,
      ),
      /mudaram/,
    );
    await assert.rejects(
      reorderStudioSubcategoryVideos(3, { ...input, type: "shorts" }, 7, db),
      /mudaram/,
    );

    const beforeFailure = await rows();
    // Force an audit write failure after the first position update.
    await sql`ALTER TABLE academy_content_events CHANGE source unavailable VARCHAR(16)`.execute(
      db,
    );
    await assert.rejects(
      reorderStudioSubcategoryVideos(
        3,
        { ...input, expectedIds: input.videoIds, videoIds: [12, 11, 10] },
        7,
        db,
      ),
    );
    assert.deepEqual(
      await rows(),
      beforeFailure,
      "All position updates rolled back",
    );
    assert.equal((await events()).length, 2);
    await sql`ALTER TABLE academy_content_events CHANGE unavailable source VARCHAR(16)`.execute(
      db,
    );

    const outcomes = await Promise.allSettled([
      reorderStudioSubcategoryVideos(
        3,
        { ...input, expectedIds: input.videoIds, videoIds: [12, 11, 10] },
        7,
        db,
      ),
      reorderStudioSubcategoryVideos(
        3,
        { ...input, expectedIds: input.videoIds, videoIds: [10, 12, 11] },
        7,
        db,
      ),
    ]);
    assert.equal(
      outcomes.filter((outcome) => outcome.status === "fulfilled").length,
      1,
    );
    assert.equal(
      outcomes.filter((outcome) => outcome.status === "rejected").length,
      1,
    );

    const sourceOrder = (await rows())
      .filter(
        (row) =>
          row.subcategory_id === 1 && [10, 11, 12].includes(row.video_id),
      )
      .map((row) => row.video_id);
    const combined = {
      type: "videos" as const,
      subcategories: [
        { subcategoryId: 1, expectedIds: sourceOrder, videoIds: [12] },
        { subcategoryId: 2, expectedIds: [10], videoIds: [11, 10] },
      ],
    };
    assert.deepEqual(await saveStudioCategoryVideoLayout(3, combined, 7, db), {
      changed: true,
    });
    assert.deepEqual(
      (await rows())
        .filter((row) => row.subcategory_id === 2)
        .map((row) => row.video_id),
      [11, 10],
    );
    assert.deepEqual(
      (await rows())
        .filter(
          (row) =>
            row.subcategory_id === 1 && [10, 11, 12].includes(row.video_id),
        )
        .map((row) => row.video_id),
      [12],
    );
    const countAfterMove = (await events()).length;
    assert.deepEqual(await saveStudioCategoryVideoLayout(3, combined, 7, db), {
      changed: false,
    });
    assert.equal((await events()).length, countAfterMove);
    const reverse = {
      type: "videos" as const,
      subcategories: [
        { subcategoryId: 1, expectedIds: [12], videoIds: [11, 12, 10] },
        { subcategoryId: 2, expectedIds: [11, 10], videoIds: [] },
      ],
    };
    const beforeCombinedFailure = await rows();
    await sql`ALTER TABLE academy_content_events CHANGE source unavailable VARCHAR(16)`.execute(
      db,
    );
    await assert.rejects(saveStudioCategoryVideoLayout(3, reverse, 7, db));
    assert.deepEqual(
      await rows(),
      beforeCombinedFailure,
      "Moves and ordering roll back together",
    );
    await sql`ALTER TABLE academy_content_events CHANGE unavailable source VARCHAR(16)`.execute(
      db,
    );
    await saveStudioCategoryVideoLayout(3, reverse, 7, db);
    assert.equal(
      (
        await db
          .selectFrom("academy_subcategories")
          .select("is_active")
          .where("id", "=", 2)
          .executeTakeFirstOrThrow()
      ).is_active,
      0,
      "Empty source is deactivated",
    );
    await assert.rejects(
      saveStudioCategoryVideoLayout(
        3,
        {
          type: "videos",
          subcategories: [
            { subcategoryId: 1, expectedIds: [11, 12, 10], videoIds: [11, 12] },
          ],
        },
        7,
        db,
      ),
      /inválida/,
    );
    await assert.rejects(
      saveStudioCategoryVideoLayout(
        3,
        {
          type: "videos",
          subcategories: [
            {
              subcategoryId: 1,
              expectedIds: [11, 12, 10],
              videoIds: [11, 12, 10, 20],
            },
          ],
        },
        7,
        db,
      ),
      /inválida/,
    );
  } finally {
    await db.destroy();
  }
});
