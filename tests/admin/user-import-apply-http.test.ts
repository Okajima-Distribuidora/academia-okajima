import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { sql } from "kysely";
import { encode } from "next-auth/jwt";
import writeXlsxFile from "write-excel-file/node";
import { getDb } from "../../lib/db";

test("HTTP local: aplica somente contas marcadas, preserva acessos, invalida conflito e repete sem mudanças", {
  skip: process.env.AUTH_TEST_HTTP !== "1",
}, async () => {
  assert.ok(
    ["localhost", "127.0.0.1"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    ),
  );
  const db = getDb(),
    ids: number[] = [];
  const base = "http://localhost:3344/api/admin/users/import";
  try {
    assert.equal(
      (await fetch(`${base}/apply`, { method: "POST" })).status,
      401,
    );
    const admin = await db
      .selectFrom("users")
      .select("id")
      .where("admin", "=", 1)
      .where("active", "=", 1)
      .where("two_factor", "=", 0)
      .executeTakeFirstOrThrow();
    const suffix = randomBytes(7).toString("hex"),
      username = `qa_apply_${suffix}`;
    const fixture = await db
      .insertInto("users")
      .values({
        username,
        email: `qa.before.${suffix}@example.com`,
        cpf: null,
        codigorca: `qa_${suffix}`,
        first_name: "Nome",
        last_name: "Anterior",
        active: 1,
        admin: 0,
        two_factor: 0,
        password: "hash-fixture-preservado",
      })
      .executeTakeFirstOrThrow();
    const id = Number(fixture.insertId);
    ids.push(id);
    const before = await sql<
      Record<string, unknown>
    >`SELECT * FROM users WHERE id=${id}`.execute(db);
    const cookie = "academia-okajima.session-token";
    const token = await encode({
      secret: process.env.AUTH_SECRET!,
      salt: cookie,
      token: { sub: String(admin.id) },
      maxAge: 300,
    });
    const headers = { cookie: `${cookie}=${token}` };
    const book = await writeXlsxFile(
      [
        ["E-mail", "CPF", "Usuário", "Nome completo"],
        [
          `qa.after.${suffix}@example.com`,
          "52998224725",
          username,
          "Nome Atualizado",
        ],
        ["email-invalido", "", `new_${suffix}`, "Conta Invalida"],
      ],
      { sheet: "Usuarios" },
      { worker: false },
    ).toArrayBuffer();
    const send = async (
      path: string,
      updates?: unknown,
      corrections?: unknown,
      auth = headers,
    ) => {
      const body = new FormData();
      body.set("file", new Blob([book]), "usuarios.xlsx");
      if (updates !== undefined) body.set("updates", JSON.stringify(updates));
      if (corrections !== undefined)
        body.set("corrections", JSON.stringify(corrections));
      return fetch(`${base}/${path}`, { method: "POST", headers: auth, body });
    };
    const normalToken = await encode({
      secret: process.env.AUTH_SECRET!,
      salt: cookie,
      token: { sub: String(id) },
      maxAge: 300,
    });
    assert.equal(
      (
        await send("apply", [{ line: 2, targetId: id }], undefined, {
          cookie: `${cookie}=${normalToken}`,
        })
      ).status,
      403,
    );
    const skipped = await send("apply", []);
    assert.equal(skipped.status, 200);
    assert.deepEqual(await skipped.json(), {
      created: 0,
      createdUsers: [],
      updated: 0,
      unchanged: 0,
      ignored: 2,
    });
    assert.deepEqual(
      (
        await sql<
          Record<string, unknown>
        >`SELECT * FROM users WHERE id=${id}`.execute(db)
      ).rows,
      before.rows,
    );
    assert.equal(
      (await send("apply", [{ line: 2, targetId: admin.id }])).status,
      409,
    );
    const response = await send("apply", [{ line: 2, targetId: id }]);
    assert.equal(response.status, 200, await response.clone().text());
    assert.deepEqual(await response.json(), {
      created: 0,
      createdUsers: [],
      updated: 1,
      unchanged: 0,
      ignored: 1,
    });
    const after = await sql<
      Record<string, unknown>
    >`SELECT * FROM users WHERE id=${id}`.execute(db);
    assert.equal(after.rows[0].email, `qa.after.${suffix}@example.com`);
    assert.equal(after.rows[0].cpf, "52998224725");
    assert.equal(after.rows[0].first_name, "Nome");
    assert.equal(after.rows[0].last_name, "Atualizado");
    const expected = {
      ...before.rows[0],
      email: `qa.after.${suffix}@example.com`,
      cpf: "52998224725",
      first_name: "Nome",
      last_name: "Atualizado",
    };
    assert.deepEqual(after.rows[0], expected);
    assert.deepEqual(
      await (await send("apply", [{ line: 2, targetId: id }])).json(),
      { created: 0, createdUsers: [], updated: 0, unchanged: 1, ignored: 1 },
    );
    assert.equal(
      (
        await db
          .selectFrom("users")
          .select("id")
          .where("username", "=", `new_${suffix}`)
          .execute()
      ).length,
      0,
    );
    const correction = [
      {
        line: 2,
        values: {
          email: `qa.corrected.${suffix}@example.com`,
          cpf: "",
          username,
          fullName: "Nome Corrigido",
        },
      },
    ];
    const corrected = await send(
      "apply",
      [{ line: 2, targetId: id }],
      correction,
    );
    assert.equal(corrected.status, 200);
    assert.equal(
      (
        await db
          .selectFrom("users")
          .select("cpf")
          .where("id", "=", id)
          .executeTakeFirstOrThrow()
      ).cpf,
      null,
    );
  } finally {
    if (ids.length)
      await db.deleteFrom("users").where("id", "in", ids).execute();
    await db.destroy();
  }
});
