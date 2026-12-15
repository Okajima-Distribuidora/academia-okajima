import assert from "node:assert/strict";
import test from "node:test";
import { libraryError } from "../../lib/library/api-error";

test("transaction and connection failures are retriable and never expose database details", async (t) => {
  const logs: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => logs.push(args));
  for (const code of ["P2028", "P2024", "P1001"]) {
    const error = Object.assign(
      new Error(
        "Prisma database mysql://private:secret@example.test SQL statement",
      ),
      { code },
    );
    const response = libraryError(error);
    assert.equal(response.status, 503);
    assert.doesNotMatch(
      JSON.stringify(await response.json()),
      /Prisma|mysql|secret|statement|example/,
    );
  }
  assert.equal(logs.length, 3);
  assert.doesNotMatch(JSON.stringify(logs), /private|secret|example|statement/);
});

test("internal database errors are 500 while business validation remains 400", async (t) => {
  t.mock.method(console, "error", () => {});
  assert.equal(
    libraryError(
      Object.assign(new Error("Prisma constraint"), { code: "P2003" }),
    ).status,
    500,
  );
  const business = libraryError(
    new Error("Uma subcategoria não está mais disponível."),
  );
  assert.equal(business.status, 400);
  assert.equal(
    (await business.json()).message,
    "Uma subcategoria não está mais disponível.",
  );
});
