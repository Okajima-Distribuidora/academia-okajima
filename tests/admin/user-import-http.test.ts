import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { unzipSync, zipSync } from "fflate";
import { encode } from "next-auth/jwt";
import writeXlsxFile from "write-excel-file/node";
import {
  USER_IMPORT_COLUMNS,
  USER_IMPORT_LIMITS,
} from "../../lib/admin/users/import/contracts";
import { getDb } from "../../lib/db";

test("HTTP local: autorização, modelo, análise real, limites e nenhum cadastro alterado", {
  skip: process.env.AUTH_TEST_HTTP !== "1",
}, async () => {
  assert.ok(
    ["localhost", "127.0.0.1"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    ),
    "Este teste só pode consultar o banco local.",
  );
  const base = "http://localhost:3344/api/admin/users/import";
  assert.equal((await fetch(`${base}/template`)).status, 401);
  assert.equal(
    (await fetch(`${base}/analyze`, { method: "POST" })).status,
    401,
  );
  const db = getDb();
  try {
    const admin = await db
      .selectFrom("users")
      .select(["id", "username"])
      .where("active", "=", 1)
      .where("admin", "=", 1)
      .where("two_factor", "=", 0)
      .executeTakeFirstOrThrow();
    const before = await db
      .selectFrom("users")
      .select(({ fn }) => fn.countAll<number>().as("total"))
      .executeTakeFirstOrThrow();
    const cookie = "academia-okajima.session-token";
    const jwt = await encode({
      secret: process.env.AUTH_SECRET!,
      salt: cookie,
      token: { sub: String(admin.id) },
      maxAge: 300,
    });
    const headers = { cookie: `${cookie}=${jwt}` };
    const template = await fetch(`${base}/template`, { headers });
    assert.equal(template.status, 200);
    assert.ok(
      template.headers
        .get("content-disposition")
        ?.includes("modelo-usuarios-academia.xlsx"),
    );
    assert.equal(template.headers.get("cache-control"), "private, no-store");
    assert.ok((await template.arrayBuffer()).byteLength > 1000);
    const suffix = randomBytes(6).toString("hex");
    const book = await writeXlsxFile(
      [
        USER_IMPORT_COLUMNS.map((column) => column.label),
        [`qa.${suffix}@example.com`, "", `qa_${suffix}`, "Pessoa Livre"],
        [
          `qa.existing.${suffix}@example.com`,
          "",
          admin.username,
          "Pessoa Existente",
        ],
        ["invalido", "123", "", "Pessoa"],
      ],
      { sheet: "Usuarios" },
      { worker: false },
    ).toArrayBuffer();
    const analyze = async (blob: Blob, corrections?: unknown) => {
      const body = new FormData();
      body.set("file", blob, "usuarios.xlsx");
      if (corrections !== undefined)
        body.set("corrections", JSON.stringify(corrections));
      return fetch(`${base}/analyze`, { method: "POST", headers, body });
    };
    const response = await analyze(new Blob([book]));
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(result.totals, {
      total: 3,
      ready: 1,
      existing: 1,
      invalid: 1,
    });
    assert.ok(
      result.rows[1].matches.some(
        (match: { id: number }) => match.id === admin.id,
      ),
    );
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const correction = {
      line: 4,
      values: {
        email: `qa.corrected.${suffix}@example.com`,
        cpf: "01234567890",
        username: `qa_corrected_${suffix}`,
        fullName: "Pessoa Corrigida",
      },
    };
    const corrected = await analyze(new Blob([book]), [correction]);
    assert.equal(corrected.status, 200);
    assert.deepEqual((await corrected.json()).totals, {
      total: 3,
      ready: 2,
      existing: 1,
      invalid: 0,
    });
    assert.equal(
      (await analyze(new Blob([book]), [{ ...correction, line: 99 }])).status,
      422,
    );
    assert.equal(
      (await analyze(new Blob([book]), [correction, correction])).status,
      422,
    );
    // A real XLSX above the former 2 MB limit must still be analyzed.
    const entries = unzipSync(new Uint8Array(book));
    entries["docProps/padding.bin"] = new Uint8Array(3 * 1024 * 1024);
    const largerBook = zipSync(entries, { level: 0 });
    assert.ok(largerBook.byteLength > 2 * 1024 * 1024);
    const largerResponse = await analyze(
      new Blob([largerBook as Uint8Array<ArrayBuffer>]),
    );
    assert.equal(largerResponse.status, 200);
    assert.deepEqual((await largerResponse.json()).totals, result.totals);
    assert.equal((await analyze(new Blob(["arquivo adulterado"]))).status, 422);
    assert.equal(
      (await analyze(new Blob([new Uint8Array(USER_IMPORT_LIMITS.bytes + 1)])))
        .status,
      413,
    );
    const after = await db
      .selectFrom("users")
      .select(({ fn }) => fn.countAll<number>().as("total"))
      .executeTakeFirstOrThrow();
    assert.equal(after.total, before.total);
  } finally {
    await db.destroy();
  }
});
