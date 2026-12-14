import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Kysely, MysqlDialect, sql } from "kysely";
import { createPool } from "mysql2";
import { databaseConfig } from "../../lib/db/config";
import type { Database } from "../../lib/db/types";
import {
  updateStudioCategory,
  updateStudioSubcategory,
} from "../../lib/studio/categories";
import {
  updateStudioVideoDetails,
  updateStudioVideoPrivacy,
} from "../../lib/studio/content";
import { updateStudioVideoCategories } from "../../lib/studio/content/categories";
import { VideoCategoryRequiredError } from "../../lib/studio/content/category-privacy";
import {
  createVideoUploadRecord,
  transitionVideoUploadStatus,
} from "../../lib/studio/uploads/records";

test("category privacy: backfill, active classification, retries, publication and rollback", {
  skip: process.env.CATEGORY_PRIVACY_TEST_DATABASE !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/academia_local");
  const db = new Kysely<Database>({
    dialect: new MysqlDialect({
      pool: createPool({
        ...databaseConfig(process.env.DATABASE_URL),
        connectionLimit: 1,
        multipleStatements: true,
      }),
    }),
  });
  const shared = globalThis as typeof globalThis & {
    academiaDb?: Kysely<Database>;
  };
  const previous = shared.academiaDb;
  shared.academiaDb = db;
  const form = (data: Record<string, string>) => {
    const result = new FormData();
    for (const [key, value] of Object.entries(data)) result.set(key, value);
    return result;
  };
  const privacy = async (id: number) =>
    (
      await db
        .selectFrom("videos")
        .select("privacy")
        .where("id", "=", id)
        .executeTakeFirstOrThrow()
    ).privacy;
  const auditCount = async () =>
    (await db.selectFrom("academy_content_events").selectAll().execute())
      .length;
  try {
    // Shadow every table used by these commands on an exclusive connection.
    for (const table of [
      "config",
      "videos",
      "academy_categories",
      "academy_subcategories",
      "academy_video_subcategories",
      "academy_content_events",
    ]) {
      const definition = await sql
        .raw<Record<string, string>>(`SHOW CREATE TABLE ${table}`)
        .execute(db);
      const ddl = definition.rows[0]["Create Table"]
        .replace("CREATE TABLE", "CREATE TEMPORARY TABLE")
        .split("\n")
        .filter(
          (line) =>
            !line.includes("FOREIGN KEY") && !line.includes("FULLTEXT KEY"),
        )
        .join("\n")
        .replace(/,\n\)/g, "\n)");
      await sql.raw(ddl).execute(db);
    }
    await db
      .insertInto("config")
      .values({ name: "home_featured_write_lock", value: "1" })
      .execute();
    await db
      .insertInto("academy_categories")
      .values([
        {
          id: 1,
          name: "Active",
          slug: "active",
          sort_order: 0,
          is_active: 1,
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          id: 2,
          name: "Inactive",
          slug: "inactive",
          sort_order: 0,
          is_active: 0,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ])
      .execute();
    await db
      .insertInto("academy_subcategories")
      .values([
        {
          id: 1,
          category_id: 1,
          name: "Active",
          slug: "active",
          sort_order: 0,
          is_active: 1,
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          id: 2,
          category_id: 1,
          name: "Inactive",
          slug: "inactive",
          sort_order: 0,
          is_active: 0,
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          id: 3,
          category_id: 2,
          name: "Inactive parent",
          slug: "parent",
          sort_order: 0,
          is_active: 1,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ])
      .execute();
    await db
      .insertInto("videos")
      .values(
        [10, 11, 12, 13, 14, 15, 16, 17].map((id) => ({
          id,
          video_id: `privacy-${id}`,
          title: `Fixture ${id}`,
          privacy: id === 12 ? 2 : id === 14 ? 1 : 0,
          is_short: id === 13 ? 1 : 0,
          upload_status:
            id === 16 ? ("cancelled" as const) : ("ready" as const),
          deleted_at: id === 15 ? new Date() : null,
        })),
      )
      .execute();
    await db
      .insertInto("academy_video_subcategories")
      .values([
        { video_id: 11, subcategory_id: 1, created_at: new Date() },
        { video_id: 12, subcategory_id: 2, created_at: new Date() },
        { video_id: 17, subcategory_id: 3, created_at: new Date() },
      ])
      .execute();
    const migration = await readFile(
      "prisma/migrations/20261214000000_private_uncategorized_videos/migration.sql",
      "utf8",
    );
    await sql.raw(migration).execute(db);
    for (const id of [10, 12, 14, 17]) assert.equal(await privacy(id), 1);
    for (const id of [11, 13, 15, 16]) assert.equal(await privacy(id), 0);
    assert.equal(await auditCount(), 3);
    await sql.raw(migration).execute(db);
    assert.equal(await auditCount(), 3, "backfill is idempotent");
    await assert.rejects(
      updateStudioVideoPrivacy("privacy-10", 0),
      VideoCategoryRequiredError,
    );
    await assert.rejects(
      updateStudioVideoPrivacy("privacy-10", 2),
      VideoCategoryRequiredError,
    );
    await updateStudioVideoCategories("privacy-10", [1], db);
    assert.equal(
      await privacy(10),
      1,
      "classification does not automatically publish",
    );
    assert.equal(await updateStudioVideoPrivacy("privacy-10", 0), true);
    assert.equal(await privacy(10), 0);
    await updateStudioVideoCategories("privacy-10", [], db);
    assert.equal(
      await privacy(10),
      1,
      "removing the last category privatizes atomically",
    );
    const count = await auditCount();
    await updateStudioVideoCategories("privacy-10", [], db);
    assert.equal(
      await auditCount(),
      count,
      "a retry does not create a duplicate event",
    );
    await db
      .insertInto("academy_subcategories")
      .values({
        id: 4,
        category_id: 1,
        name: "Other",
        slug: "other",
        sort_order: 0,
        is_active: 1,
        created_at: new Date(),
        updated_at: new Date(),
      })
      .execute();
    await updateStudioVideoCategories("privacy-11", [1, 4], db);
    assert.equal(
      (
        await updateStudioSubcategory(
          1,
          form({ subcategoryId: "1", name: "Active", status: "inactive" }),
          db,
        )
      ).status,
      "success",
    );
    assert.equal(
      await privacy(11),
      0,
      "another active category keeps the video public",
    );
    await updateStudioSubcategory(
      1,
      form({ subcategoryId: "4", name: "Other", status: "inactive" }),
      db,
    );
    assert.equal(await privacy(11), 1, "the last active category is required");
    await updateStudioSubcategory(
      1,
      form({ subcategoryId: "1", name: "Active", status: "active" }),
      db,
    );
    assert.equal(await privacy(11), 1);
    await updateStudioVideoPrivacy("privacy-11", 0);
    await updateStudioCategory(
      1,
      form({ name: "Active", status: "inactive" }),
      db,
    );
    assert.equal(await privacy(11), 1, "inactive parents also force private");
    await updateStudioCategory(
      1,
      form({ name: "Active", status: "active" }),
      db,
    );
    await updateStudioVideoPrivacy("privacy-11", 0);
    await updateStudioVideoDetails(
      "privacy-11",
      form({ title: "Fixture 11", subcategoryId: "" }),
    );
    assert.equal(
      await privacy(11),
      1,
      "legacy details form enforces the same rule",
    );
    await updateStudioVideoCategories("privacy-11", [1], db);
    await updateStudioVideoPrivacy("privacy-11", 0);
    await sql`ALTER TABLE academy_content_events CHANGE action broken_action VARCHAR(64) NOT NULL`.execute(
      db,
    );
    await assert.rejects(updateStudioVideoCategories("privacy-11", [], db));
    assert.equal(
      await privacy(11),
      0,
      "audit failure rolls back the privacy change",
    );
    assert.ok(
      await db
        .selectFrom("academy_video_subcategories")
        .select("video_id")
        .where("video_id", "=", 11)
        .executeTakeFirst(),
      "audit failure rolls back category removal",
    );
    await sql`ALTER TABLE academy_content_events CHANGE broken_action action VARCHAR(64) NOT NULL`.execute(
      db,
    );
    assert.equal(
      await privacy(13),
      0,
      "Shorts stay independent of category rules",
    );
    const upload = {
      userId: 1,
      title: "New upload",
      size: 100,
      vimeoVideoId: "1234567890",
    };
    const newId = await createVideoUploadRecord(upload);
    assert.equal(await privacy(newId), 1, "uploads begin private");
    await transitionVideoUploadStatus({
      ...upload,
      databaseVideoId: newId,
      from: ["uploading"],
      to: "ready",
    });
    assert.equal(
      await privacy(newId),
      1,
      "completion cannot publish an unclassified video",
    );
  } finally {
    shared.academiaDb = previous;
    await db.destroy();
  }
});
