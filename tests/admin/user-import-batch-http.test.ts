import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { sql } from "kysely";
import { encode } from "next-auth/jwt";
import writeXlsxFile from "write-excel-file/node";
import type { UserImportApplied } from "../../lib/admin/users/import/contracts";
import { PasswordUtils } from "../../lib/auth/password";
import { createUsersRepository } from "../../lib/auth/users";
import { getDb } from "../../lib/db";

test("HTTP local: novos + marcado + desmarcado, senhas, repetição e aplicação concorrente sem duplicação", {
  skip: process.env.AUTH_TEST_HTTP !== "1",
}, async () => {
  assert.ok(
    ["localhost", "127.0.0.1"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    ),
  );
  const db = getDb(),
    suffix = randomBytes(7).toString("hex"),
    names = ["marked", "skipped", "newcpf", "newrandom", "concurrent"].map(
      (n) => `qa_batch_${n}_${suffix}`,
    );
  try {
    const admin = await db
      .selectFrom("users")
      .select("id")
      .where("admin", "=", 1)
      .where("active", "=", 1)
      .where("two_factor", "=", 0)
      .executeTakeFirstOrThrow();
    const existingIds: number[] = [];
    for (let i = 0; i < 2; i++) {
      const inserted = await db
        .insertInto("users")
        .values({
          username: names[i],
          email: `before.${i}.${suffix}@example.com`,
          cpf: null,
          codigorca: `qa_${i}_${suffix}`,
          first_name: "Nome",
          last_name: i ? "Pulado" : "Marcado",
          password: "hash-preservado",
          admin: 0,
          active: 1,
          two_factor: 0,
        })
        .executeTakeFirstOrThrow();
      existingIds.push(Number(inserted.insertId));
    }
    const snapshots = await db
      .selectFrom("users")
      .selectAll()
      .where("id", "in", existingIds)
      .orderBy("id")
      .execute();
    const cookie = "academia-okajima.session-token",
      jwt = await encode({
        secret: process.env.AUTH_SECRET!,
        salt: cookie,
        token: { sub: String(admin.id) },
        maxAge: 300,
      });
    const book = await writeXlsxFile(
      [
        ["E-mail", "CPF", "Usuário", "Nome completo"],
        [
          `new.cpf.${suffix}@example.com`,
          "01234567890",
          names[2],
          "Novo Com Cpf",
        ],
        [`new.random.${suffix}@example.com`, "", names[3], "Novo Sem Cpf"],
        [`updated.${suffix}@example.com`, "", names[0], "Nome Atualizado"],
        [`skip.change.${suffix}@example.com`, "", names[1], "Nao Atualizar"],
        ["invalido", "123", `invalid_${suffix}`, "Dados Invalidos"],
      ],
      { sheet: "Usuarios" },
      { worker: false },
    ).toArrayBuffer();
    const send = async (
      buffer: ArrayBuffer,
      updates: unknown,
      creates?: unknown,
    ) => {
      const form = new FormData();
      form.set("file", new Blob([buffer]), "lote.xlsx");
      form.set("updates", JSON.stringify(updates));
      if (creates !== undefined) form.set("creates", JSON.stringify(creates));
      return fetch("http://localhost:3344/api/admin/users/import/apply", {
        method: "POST",
        headers: { cookie: `${cookie}=${jwt}` },
        body: form,
      });
    };
    assert.equal(
      (await send(book, [{ line: 4, targetId: admin.id }], [2, 3])).status,
      409,
    );
    assert.equal(
      (
        await db
          .selectFrom("users")
          .select("id")
          .where("username", "in", names.slice(2))
          .execute()
      ).length,
      0,
    );
    const updates = [{ line: 4, targetId: existingIds[0] }],
      creates = [2, 3];
    // An empty browser creation plan must not suppress valid new users.
    const response = await send(book, updates, []);
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const result = (await response.json()) as UserImportApplied;
    assert.deepEqual(
      {
        created: result.created,
        updated: result.updated,
        unchanged: result.unchanged,
        ignored: result.ignored,
      },
      { created: 2, updated: 1, unchanged: 0, ignored: 2 },
    );
    assert.equal(result.createdUsers[0].temporaryPassword, "012890");
    assert.match(result.createdUsers[1].temporaryPassword, /^\d{6}$/);
    for (const user of result.createdUsers) {
      const saved = await db
        .selectFrom("users")
        .selectAll()
        .where("id", "=", user.id)
        .executeTakeFirstOrThrow();
      assert.equal(saved.username, user.username);
      assert.equal(saved.email, user.email);
      assert.equal(saved.codigorca, "");
      assert.equal(saved.admin, 0);
      assert.equal(saved.active, 1);
      assert.equal(saved.must_change_password, 0);
      assert.equal(
        await PasswordUtils.comparePassword(
          user.temporaryPassword,
          saved.password,
        ),
        true,
      );
      assert.equal(
        (await createUsersRepository(db).findCandidates(user.email))[0].id,
        user.id,
      );
    }
    const after = await db
      .selectFrom("users")
      .selectAll()
      .where("id", "in", existingIds)
      .orderBy("id")
      .execute();
    assert.deepEqual(after[1], snapshots[1]);
    assert.deepEqual(after[0], {
      ...snapshots[0],
      email: `updated.${suffix}@example.com`,
      first_name: "Nome",
      last_name: "Atualizado",
    });
    const repeated = (await (
      await send(book, updates, creates)
    ).json()) as UserImportApplied;
    assert.deepEqual(repeated, {
      created: 0,
      createdUsers: [],
      updated: 0,
      unchanged: 1,
      ignored: 4,
    });
    const concurrentBook = await writeXlsxFile(
      [
        ["E-mail", "CPF", "Usuário", "Nome completo"],
        [
          `concurrent.${suffix}@example.com`,
          "",
          names[4],
          "Concorrencia Teste",
        ],
      ],
      { sheet: "Usuarios" },
      { worker: false },
    ).toArrayBuffer();
    const responses = await Promise.all([
      send(concurrentBook, []),
      send(concurrentBook, []),
    ]);
    let created = 0;
    for (const r of responses) {
      assert.ok(
        [200, 503].includes(r.status),
        `Unexpected concurrent status ${r.status}`,
      );
      if (r.ok) created += ((await r.json()) as UserImportApplied).created;
    }
    assert.equal(created, 1);
    assert.equal(
      (
        await db
          .selectFrom("users")
          .select("id")
          .where("username", "=", names[4])
          .execute()
      ).length,
      1,
    );
    const retry = await send(concurrentBook, []);
    assert.equal(retry.status, 200);
    assert.equal((await retry.json()).created, 0);
  } finally {
    await db.deleteFrom("users").where("username", "in", names).execute();
    await db.destroy();
  }
});
