import assert from "node:assert/strict";
import { test } from "node:test";
import { Kysely, MysqlDialect, sql } from "kysely";
import { createPool } from "mysql2";
import { parseUserImportMatrix } from "../../lib/admin/users/import/model";
import { findUserImportMatches } from "../../lib/admin/users/import/repository";
import { databaseConfig } from "../../lib/db/config";
import type { Database } from "../../lib/db/types";

test("análise em MySQL: collation, CPF legado, RCA com zero, múltiplas contas e schema sem CPF", {
  skip: process.env.AUTH_TEST_DATABASE !== "1",
}, async () => {
  const db = new Kysely<Database>({
    dialect: new MysqlDialect({
      pool: createPool({
        ...databaseConfig(process.env.DATABASE_URL),
        connectionLimit: 1,
      }),
    }),
  });
  try {
    // Shadow only on this connection. Real users and legacy records are untouched.
    await sql`CREATE TEMPORARY TABLE users (id INT PRIMARY KEY, username VARCHAR(255), email VARCHAR(255) CHARACTER SET latin1, codigorca VARCHAR(32), first_name VARCHAR(50), last_name VARCHAR(50), cpf CHAR(11) NULL) DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci`.execute(
      db,
    );
    await sql`CREATE TEMPORARY TABLE app_login (CODIGORCA INT, CPF VARCHAR(14))`.execute(
      db,
    );
    await sql`INSERT INTO users VALUES (1, 'José', 'jose@example.com', '007430', 'José', 'Silva', NULL), (2, 'Outra', 'compartilhado@example.com', '2', 'Outra', 'Pessoa', '01234567890'), (3, 'Outra', 'compartilhado@example.com', '3', 'Terceira', 'Pessoa', NULL)`.execute(
      db,
    );
    await sql`INSERT INTO app_login VALUES (7430, '529.982.247-25'), (99999, '111.111.111-11')`.execute(
      db,
    );
    const rows = parseUserImportMatrix([
      ["E-mail", "CPF", "Usuário", "Nome completo"],
      ["novo@example.com", "52998224725", "jose", "Pessoa Teste"],
      ["compartilhado@example.com", "01234567890", "novo", "Outra Pessoa"],
      ["livre@example.com", "", "livre", "Pessoa Livre"],
    ]);
    const matches = await findUserImportMatches(rows, db, {
      userCpf: true,
      legacyCpf: true,
    });
    assert.deepEqual(matches.get(2)?.[0].fields, ["username", "cpf"]);
    assert.equal(matches.get(2)?.[0].id, 1);
    assert.equal(matches.get(3)?.length, 2);
    assert.deepEqual(matches.get(3)?.[0].fields, ["email", "cpf"]);
    assert.equal(matches.has(4), false);
    await sql`ALTER TABLE users DROP COLUMN cpf`.execute(db);
    const legacyOnly = await findUserImportMatches(rows, db, {
      userCpf: false,
      legacyCpf: true,
    });
    assert.ok(legacyOnly.get(2)?.[0].fields.includes("cpf"));
    assert.equal(legacyOnly.get(3)?.length, 2);
    assert.equal(
      (
        await sql<{ total: number }>`SELECT COUNT(*) total FROM users`.execute(
          db,
        )
      ).rows[0].total,
      3,
    );
  } finally {
    await db.destroy();
  }
});
