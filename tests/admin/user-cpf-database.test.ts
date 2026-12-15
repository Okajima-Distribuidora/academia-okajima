import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Kysely, MysqlDialect, sql } from "kysely";
import { createPool } from "mysql2";
import { databaseConfig } from "../../lib/db/config";

test("migration de CPF preserva contas e senhas em tabela temporária isolada", {
  skip: process.env.AUTH_TEST_DATABASE !== "1",
}, async () => {
  // One connection: this table shadows users without altering shared accounts.
  const db = new Kysely<Record<string, never>>({
    dialect: new MysqlDialect({
      pool: createPool({
        ...databaseConfig(process.env.DATABASE_URL),
        connectionLimit: 1,
      }),
    }),
  });
  try {
    await sql`CREATE TEMPORARY TABLE users (id INT PRIMARY KEY, password VARCHAR(255))`.execute(
      db,
    );
    await sql`INSERT INTO users (id, password) VALUES (1, 'existing-hash')`.execute(
      db,
    );
    const migration = await readFile(
      new URL(
        "../../prisma/migrations/20261215000000_user_cpf/migration.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await sql.raw(migration).execute(db);
    const legacy = await sql<{
      cpf: string | null;
      password: string;
    }>`SELECT cpf, password FROM users WHERE id = 1`.execute(db);
    assert.deepEqual(legacy.rows, [{ cpf: null, password: "existing-hash" }]);
    await sql`INSERT INTO users (id, cpf) VALUES (2, '01234567890'), (3, NULL)`.execute(
      db,
    );
    const rows = await sql<{
      id: number;
      cpf: string | null;
    }>`SELECT id, cpf FROM users ORDER BY id`.execute(db);
    assert.deepEqual(rows.rows, [
      { id: 1, cpf: null },
      { id: 2, cpf: "01234567890" },
      { id: 3, cpf: null },
    ]);
  } finally {
    await db.destroy();
  }
});
