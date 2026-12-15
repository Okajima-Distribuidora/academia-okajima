import assert from "node:assert/strict";
import { test } from "node:test";
import { Kysely, MysqlDialect, sql } from "kysely";
import { createPool } from "mysql2";
import { applyUserImportBatch } from "../../lib/admin/users/import/apply";
import {
  parseUserImportMatrix,
  parseUserImportUpdates,
} from "../../lib/admin/users/import/model";
import { databaseConfig } from "../../lib/db/config";
import type { Database } from "../../lib/db/types";

async function applyUserImportUpdates(
  rows: import("../../lib/admin/users/import/contracts").UserImportRow[],
  updates: import("../../lib/admin/users/import/contracts").UserImportUpdate[],
  db: Kysely<Database>,
  capabilities: { userCpf: boolean; legacyCpf: boolean },
) {
  const { created, createdUsers, ...result } = await applyUserImportBatch(
    rows,
    { updates, creates: [] },
    db,
    capabilities,
  );
  assert.equal(created, 0);
  assert.deepEqual(createdUsers, []);
  return result;
}
const header = ["E-mail", "CPF", "Usuário", "Nome completo"];
const capabilities = { userCpf: true, legacyCpf: false };
test("aplicação: transação atômica, campos preservados, idempotência e rejeição de vínculos inválidos", {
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
    await sql`CREATE TEMPORARY TABLE users (id INT PRIMARY KEY, username VARCHAR(255), email VARCHAR(255), codigorca VARCHAR(32), first_name VARCHAR(50), last_name VARCHAR(50), cpf CHAR(11) NULL, password VARCHAR(255), admin INT, active INT, gender VARCHAR(10), time INT, must_change_password INT, two_factor INT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.execute(
      db,
    );
    await sql`INSERT INTO users VALUES (1, 'pessoa.um', 'um@example.com', '0001', 'Nome', 'Antigo', NULL, 'senha-preservada', 1, 0, 'female', 42, 1, 1), (2, 'pessoa.dois', 'dois@example.com', '0002', 'Segunda', 'Pessoa', NULL, 'outra-senha', 0, 1, 'male', 43, 0, 0), (3, 'sem.marcacao', 'tres@example.com', '3', 'Terceira', 'Pessoa', NULL, 'senha', 0, 1, 'male', 44, 0, 0)`.execute(
      db,
    );
    const snapshot = () =>
      sql<Record<string, unknown>>`SELECT * FROM users ORDER BY id`
        .execute(db)
        .then((r) => r.rows);
    const before = await snapshot();
    const skippedRows = parseUserImportMatrix([
      header,
      ["invalido", "123", "pessoa.um", "Nome Antigo"],
    ]);
    assert.deepEqual(
      await applyUserImportUpdates(skippedRows, [], db, {
        userCpf: false,
        legacyCpf: false,
      }),
      { updated: 0, unchanged: 0, ignored: 1 },
    );
    assert.deepEqual(await snapshot(), before);
    const rows = parseUserImportMatrix([
      header,
      ["nova@example.com", "52998224725", "pessoa.um", "Nome Atualizado"],
      ["dois@example.com", "", "pessoa.dois", "Segunda Pessoa"],
      ["novo@example.com", "", "novo", "Conta Nova"],
    ]);
    const updates = [
      { line: 2, targetId: 1 },
      { line: 3, targetId: 2 },
    ];
    assert.deepEqual(
      await applyUserImportUpdates(rows, updates, db, capabilities),
      { updated: 1, unchanged: 1, ignored: 1 },
    );
    const after = await snapshot();
    assert.equal(after[0].email, "nova@example.com");
    assert.equal(after[0].cpf, "52998224725");
    assert.equal(after[0].last_name, "Atualizado");
    for (const key of [
      "password",
      "codigorca",
      "admin",
      "active",
      "gender",
      "time",
      "must_change_password",
      "two_factor",
    ])
      assert.equal(after[0][key], before[0][key], key);
    assert.deepEqual(after.slice(1), before.slice(1));
    assert.deepEqual(
      await applyUserImportUpdates(rows, updates, db, capabilities),
      { updated: 0, unchanged: 2, ignored: 1 },
    );
    for (const selection of [
      [{ line: 2, targetId: 3 }],
      [{ line: 4, targetId: 3 }],
      [{ line: 99, targetId: 1 }],
      [
        { line: 2, targetId: 1 },
        { line: 2, targetId: 1 },
      ],
    ])
      await assert.rejects(
        applyUserImportUpdates(rows, selection, db, capabilities),
      );
    const invalid = parseUserImportMatrix([
      header,
      ["nova@example.com", "123", "pessoa.um", "Nome Atualizado"],
    ]);
    await assert.rejects(
      applyUserImportUpdates(
        invalid,
        [{ line: 2, targetId: 1 }],
        db,
        capabilities,
      ),
    );
    // A failure on the second UPDATE must roll the first one back.
    const failing = parseUserImportMatrix([
      header,
      ["modifica@example.com", "", "pessoa.um", "Primeira Mudanca"],
      ["dois@example.com", "", "pessoa.dois", "Falhar Teste"],
    ]);
    let writes = 0;
    const failingDb = db.withPlugin({
      transformQuery(args) {
        if (args.node.kind === "UpdateQueryNode" && ++writes === 2)
          throw new Error("Falha simulada na segunda gravação");
        return args.node;
      },
      async transformResult(args) {
        return args.result;
      },
    });
    await assert.rejects(
      applyUserImportUpdates(failing, updates, failingDb, capabilities),
      /segunda gravação/,
    );
    assert.deepEqual(await snapshot(), after);
    await sql`UPDATE users SET email='nova@example.com' WHERE id=3`.execute(db);
    await assert.rejects(
      applyUserImportUpdates(rows, updates, db, capabilities),
      /Reanalise/,
    );
    assert.equal((await snapshot())[0].email, "nova@example.com");
    await sql`UPDATE users SET email='tres@example.com' WHERE id=3`.execute(db);
    const clearCpf = parseUserImportMatrix([
      header,
      ["nova@example.com", "", "pessoa.um", "Nome Atualizado"],
    ]);
    assert.equal(
      (
        await applyUserImportUpdates(
          clearCpf,
          [{ line: 2, targetId: 1 }],
          db,
          capabilities,
        )
      ).updated,
      1,
    );
    assert.equal((await snapshot())[0].cpf, null);
    await assert.rejects(
      applyUserImportUpdates(rows, updates, db, {
        userCpf: false,
        legacyCpf: false,
      }),
      /estrutura/,
    );
  } finally {
    await db.destroy();
  }
});

test("seleção de atualizações rejeita IDs, linhas e payloads repetidos ou adulterados", () => {
  assert.deepEqual(parseUserImportUpdates('[{"line":2,"targetId":1}]'), [
    { line: 2, targetId: 1 },
  ]);
  assert.deepEqual(parseUserImportUpdates("[]"), []);
  for (const value of [
    null,
    "{",
    '[{"line":1,"targetId":1}]',
    '[{"line":2,"targetId":-1}]',
    '[{"line":2,"targetId":1,"admin":true}]',
    '[{"line":2,"targetId":1},{"line":3,"targetId":1}]',
  ])
    assert.throws(() => parseUserImportUpdates(value));
});
