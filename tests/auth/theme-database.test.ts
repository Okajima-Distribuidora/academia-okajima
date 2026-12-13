import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Kysely, MysqlDialect, sql } from "kysely";
import { createPool } from "mysql2";
import { databaseConfig } from "../../lib/db/config";
import type { Database } from "../../lib/db/types";
import { updateThemePreference } from "../../lib/theme/preferences";

test("theme migration and writes: isolated MySQL temporary table", {
  skip: process.env.AUTH_TEST_DATABASE !== "1",
}, async () => {
  // A single dedicated connection shadows users only within this test.
  const db = new Kysely<Database>({
    dialect: new MysqlDialect({
      pool: createPool({
        ...databaseConfig(process.env.DATABASE_URL),
        connectionLimit: 1,
      }),
    }),
  });
  try {
    await sql`CREATE TEMPORARY TABLE users (id INT NOT NULL PRIMARY KEY)`.execute(
      db,
    );
    await sql`INSERT INTO users (id) VALUES (41), (42)`.execute(db);
    const migration = await readFile(
      new URL(
        "../../prisma/migrations/20261212000000_user_theme_preference/migration.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await sql.raw(migration).execute(db);
    const themes = () =>
      db
        .selectFrom("users")
        .select(["id", "theme_preference"])
        .orderBy("id")
        .execute();
    assert.deepEqual(await themes(), [
      { id: 41, theme_preference: "light" },
      { id: 42, theme_preference: "light" },
    ]);
    await sql`INSERT INTO users (id) VALUES (43)`.execute(db);
    assert.equal((await themes())[2].theme_preference, "light");
    for (const theme of ["dark", "system", "light", "dark"] as const) {
      await updateThemePreference(db, { id: "41" }, "41", theme);
      await updateThemePreference(db, { id: "41" }, "41", theme);
      assert.equal((await themes())[0].theme_preference, theme);
    }
    await updateThemePreference(db, null, "41", "light");
    await updateThemePreference(db, { id: "42" }, "41", "light");
    await updateThemePreference(db, { id: "41" }, "41", "invalid");
    assert.deepEqual((await themes()).slice(0, 2), [
      { id: 41, theme_preference: "dark" },
      { id: 42, theme_preference: "light" },
    ]);
    await assert.rejects(
      sql`UPDATE users SET theme_preference = 'invalid' WHERE id = 41`.execute(
        db,
      ),
    );
    await assert.rejects(
      sql`UPDATE users SET theme_preference = NULL WHERE id = 41`.execute(db),
    );
  } finally {
    await db.destroy();
  }
});
