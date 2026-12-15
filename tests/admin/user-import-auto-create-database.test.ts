import assert from "node:assert/strict";
import { test } from "node:test";
import { Kysely, MysqlDialect, sql } from "kysely";
import { createPool } from "mysql2";
import { applyUserImportFile } from "../../lib/admin/users/import/apply";
import { parseUserImportMatrix } from "../../lib/admin/users/import/model";
import { databaseConfig } from "../../lib/db/config";
import type { Database } from "../../lib/db/types";

test("sem plano de criação do navegador: cadastra nove novos e pula o existente desmarcado", {
  skip: process.env.AUTH_TEST_DATABASE !== "1",
}, async () => {
  assert.ok(
    ["localhost", "127.0.0.1"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    ),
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
    await sql`CREATE TEMPORARY TABLE users (id INT PRIMARY KEY AUTO_INCREMENT,username VARCHAR(255),email VARCHAR(255),cpf CHAR(11) NULL,codigorca VARCHAR(32),first_name VARCHAR(50),last_name VARCHAR(50),password VARCHAR(255),active INT,admin INT,two_factor INT,must_change_password INT,time INT,registered VARCHAR(40)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.execute(
      db,
    );
    await sql`INSERT INTO users VALUES (1,'OKAJIMA','original@example.com',NULL,'001','Nome','Original','senha-original',1,1,0,0,42,'2020/01')`.execute(
      db,
    );
    const before = await sql`SELECT * FROM users WHERE id=1`.execute(db);
    const matrix = [
      ["E-mail", "CPF", "Usuário", "Nome completo"],
      ["nao-atualizar@example.com", "", "OKAJIMA", "Nome Diferente"],
      ...Array.from({ length: 9 }, (_, i) => [
        `novo.${i}@example.com`,
        "",
        `novo_${i}`,
        `Pessoa Nova ${i}`,
      ]),
    ];
    const rows = parseUserImportMatrix(matrix);
    const result = await applyUserImportFile(rows, [], db, {
      userCpf: true,
      legacyCpf: false,
    });
    assert.deepEqual(
      {
        created: result.created,
        updated: result.updated,
        unchanged: result.unchanged,
        ignored: result.ignored,
      },
      { created: 9, updated: 0, unchanged: 0, ignored: 1 },
    );
    assert.equal(result.createdUsers.length, 9);
    assert.deepEqual(
      (await sql`SELECT * FROM users WHERE id=1`.execute(db)).rows,
      before.rows,
    );
    assert.equal(
      (await db.selectFrom("users").select("id").execute()).length,
      10,
    );
    const repeated = await applyUserImportFile(rows, [], db, {
      userCpf: true,
      legacyCpf: false,
    });
    assert.equal(repeated.created, 0);
    assert.equal(repeated.ignored, 10);
    assert.equal(
      (await db.selectFrom("users").select("id").execute()).length,
      10,
    );
  } finally {
    await db.destroy();
  }
});
