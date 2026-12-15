import assert from "node:assert/strict";
import { test } from "node:test";
import { Kysely, MysqlDialect, sql } from "kysely";
import { createPool } from "mysql2";
import { applyUserImportBatch } from "../../lib/admin/users/import/apply";
import {
  parseUserImportCreates,
  parseUserImportMatrix,
} from "../../lib/admin/users/import/model";
import { PasswordUtils } from "../../lib/auth/password";
import { createUsersRepository } from "../../lib/auth/users";
import { databaseConfig } from "../../lib/db/config";
import type { Database } from "../../lib/db/types";

const header = ["E-mail", "CPF", "Usuário", "Nome completo"],
  caps = { userCpf: true, legacyCpf: false };
test("lote misto: cria novos com senhas válidas, atualiza marcado, pula desmarcado, repete sem duplicar e desfaz tudo em falha", {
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
    await sql`CREATE TEMPORARY TABLE users (id INT PRIMARY KEY AUTO_INCREMENT, username VARCHAR(255), email VARCHAR(255), codigorca VARCHAR(32), first_name VARCHAR(50), last_name VARCHAR(50), cpf CHAR(11) NULL, password VARCHAR(255), admin INT, active INT, gender VARCHAR(10) DEFAULT 'male', time INT, registered VARCHAR(40), must_change_password INT DEFAULT 0, two_factor INT, theme_preference VARCHAR(10) DEFAULT 'light') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.execute(
      db,
    );
    await sql`INSERT INTO users (id,username,email,codigorca,first_name,last_name,cpf,password,admin,active,time,registered,two_factor) VALUES (1,'marcado','antes@example.com','001','Nome','Anterior','01234567890','senha-existente',1,0,42,'2020/01',1),(2,'pulado','pulado@example.com','002','Nome','Preservado',NULL,'senha-pulada',0,1,43,'2020/02',0)`.execute(
      db,
    );
    const snapshot = () =>
      sql<Record<string, unknown>>`SELECT * FROM users ORDER BY id`
        .execute(db)
        .then((r) => r.rows);
    const before = await snapshot();
    const rows = parseUserImportMatrix([
      header,
      ["novo@example.com", "52998224725", "novo", "Novo Com Cpf"],
      ["aleatorio@example.com", "", "aleatorio", "Novo Sem Cpf"],
      ["atualizado@example.com", "", "marcado", "Nome Atualizado"],
      ["nao-aplicar@example.com", "", "pulado", "Nao Substituir"],
      ["invalido", "123", "invalido", "Usuario Invalido"],
    ]);
    const batch = { updates: [{ line: 4, targetId: 1 }], creates: [2, 3] };
    const result = await applyUserImportBatch(rows, batch, db, caps);
    assert.deepEqual(
      {
        created: result.created,
        updated: result.updated,
        unchanged: result.unchanged,
        ignored: result.ignored,
      },
      { created: 2, updated: 1, unchanged: 0, ignored: 2 },
    );
    assert.equal(result.createdUsers.length, 2);
    assert.equal(result.createdUsers[0].temporaryPassword, "529725");
    assert.match(result.createdUsers[1].temporaryPassword, /^\d{6}$/);
    const after = await snapshot();
    assert.equal(after.length, 4);
    assert.deepEqual(after[1], before[1]);
    for (const key of [
      "password",
      "codigorca",
      "admin",
      "active",
      "gender",
      "time",
      "registered",
      "two_factor",
    ])
      assert.equal(after[0][key], before[0][key]);
    assert.equal(after[0].email, "atualizado@example.com");
    assert.equal(after[0].cpf, null);
    for (const user of result.createdUsers) {
      const stored = after.find((r) => r.id === user.id)!;
      assert.equal(stored.active, 1);
      assert.equal(stored.admin, 0);
      assert.equal(stored.codigorca, "");
      assert.equal(stored.must_change_password, 0);
      assert.ok(Number(stored.time) > 0);
      assert.match(String(stored.registered), /^\d{4}\/\d{2}$/);
      assert.notEqual(stored.password, user.temporaryPassword);
      assert.equal(
        await PasswordUtils.comparePassword(
          user.temporaryPassword,
          String(stored.password),
        ),
        true,
      );
      const candidates = await createUsersRepository(db).findCandidates(
        user.email,
      );
      assert.equal(candidates.length, 1);
      assert.equal(candidates[0].id, user.id);
    }
    const repeated = await applyUserImportBatch(rows, batch, db, caps);
    assert.equal(repeated.created, 0);
    assert.equal(repeated.updated, 0);
    assert.equal(repeated.unchanged, 1);
    assert.equal(repeated.ignored, 4);
    assert.deepEqual(repeated.createdUsers, []);
    assert.deepEqual(await snapshot(), after);
    const noUpdate = await applyUserImportBatch(
      rows,
      { updates: [], creates: [2, 3] },
      db,
      caps,
    );
    assert.equal(noUpdate.ignored, 5);
    assert.deepEqual(await snapshot(), after);
    const rollback = parseUserImportMatrix([
      header,
      ["rollback@example.com", "", "rollback", "Conta Rollback"],
      ["modifica@example.com", "", "marcado", "Nome Outra Vez"],
    ]);
    const failingDb = db.withPlugin({
      transformQuery(args) {
        if (args.node.kind === "UpdateQueryNode")
          throw new Error("Falha após criar, antes de atualizar");
        return args.node;
      },
      async transformResult(args) {
        return args.result;
      },
    });
    await assert.rejects(
      applyUserImportBatch(
        rollback,
        { updates: [{ line: 3, targetId: 1 }], creates: [2] },
        failingDb,
        caps,
      ),
      /Falha após criar/,
    );
    assert.deepEqual(await snapshot(), after);
    await assert.rejects(
      applyUserImportBatch(rows, { updates: [], creates: [6] }, db, caps),
      /inconsistências/,
    );
    await assert.rejects(
      applyUserImportBatch(
        rows,
        { updates: [{ line: 4, targetId: 1 }], creates: [4] },
        db,
        caps,
      ),
      /repetidos/,
    );
    await assert.rejects(
      applyUserImportBatch(rollback, { updates: [], creates: [2] }, db, {
        userCpf: false,
        legacyCpf: false,
      }),
      /estrutura/,
    );
  } finally {
    await db.destroy();
  }
});
test("seleção de novos valida limites e duplicação de linhas", () => {
  assert.deepEqual(parseUserImportCreates("[2,3]"), [2, 3]);
  assert.deepEqual(parseUserImportCreates(null), []);
  for (const raw of ["{", "[2,2]", "[1]", "[1002]", '["2"]'])
    assert.throws(() => parseUserImportCreates(raw));
});
