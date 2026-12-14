import assert from "node:assert/strict";
import test from "node:test";
import type { Kysely } from "kysely";
import type { Database } from "../../lib/db/types";
import {
  updateStudioCategory,
  updateStudioSubcategory,
} from "../../lib/studio/categories";

function fixture() {
  const writes: Array<{
    table: string;
    data: Record<string, unknown>;
    filters: unknown[][];
  }> = [];
  const state = { exists: true, fail: false };
  const tx = {
    selectFrom() {
      const query = {
        select() {
          return query;
        },
        where() {
          return query;
        },
        orderBy() {
          return query;
        },
        forUpdate() {
          return query;
        },
        async executeTakeFirstOrThrow() {
          return { id: 1 };
        },
        async execute() {
          return [];
        },
      };
      return query;
    },
    updateTable(table: string) {
      const record = {
        table,
        data: {} as Record<string, unknown>,
        filters: [] as unknown[][],
      };
      const query = {
        set(data: Record<string, unknown>) {
          record.data = data;
          return query;
        },
        where(...args: unknown[]) {
          record.filters.push(args);
          return query;
        },
        async executeTakeFirst() {
          if (state.fail) throw new Error("Database unavailable");
          writes.push(record);
          return { numUpdatedRows: BigInt(state.exists ? 1 : 0) };
        },
      };
      return query;
    },
  };
  const db = {
    transaction: () => ({
      execute: (run: (tx: unknown) => unknown) => run(tx),
    }),
  } as unknown as Kysely<Database>;
  return { db, writes, state };
}

for (const subcategory of [false, true]) {
  test(`${subcategory ? "subcategory" : "category"} edits validate input, preserve identifiers and handle failures`, async () => {
    const { db, writes, state } = fixture();
    const form = (values: Record<string, string> = {}) => {
      const data = new FormData();
      for (const [key, value] of Object.entries({
        subcategoryId: "12",
        name: " Nova categoria ",
        description: " Texto ",
        status: "active",
        ...values,
      }))
        data.set(key, value);
      return data;
    };
    const save = (values: Record<string, string> = {}) =>
      subcategory
        ? updateStudioSubcategory(7, form(values), db)
        : updateStudioCategory(7, form(values), db);
    const invalidInputs: Record<string, string>[] = [
      { name: " " },
      { name: "x".repeat(121) },
      { description: "x".repeat(501) },
      { status: "archived" },
    ];
    for (const input of invalidInputs)
      assert.equal((await save(input)).status, "error");
    assert.equal(writes.length, 0);
    if (subcategory)
      assert.equal((await save({ subcategoryId: "0" })).status, "error");
    assert.equal((await save()).status, "success");
    assert.equal(
      writes[0].table,
      subcategory ? "academy_subcategories" : "academy_categories",
    );
    assert.deepEqual(
      writes[0].filters,
      subcategory
        ? [
            ["id", "=", 12],
            ["category_id", "=", 7],
          ]
        : [["id", "=", 7]],
    );
    assert.equal(writes[0].data.name, "Nova categoria");
    assert.equal(writes[0].data.description, "Texto");
    assert.equal(writes[0].data.is_active, 1);
    assert.ok(writes[0].data.updated_at instanceof Date);
    assert.equal(writes[0].data.slug, undefined, "public slug stays stable");
    assert.equal((await save({ status: "inactive" })).status, "success");
    assert.equal(writes[1].data.is_active, 0);
    assert.equal(
      (await save()).status,
      "success",
      "retries update the same record",
    );
    state.exists = false;
    assert.equal((await save()).status, "error");
    state.fail = true;
    await assert.rejects(save(), /Database unavailable/);
  });
}
