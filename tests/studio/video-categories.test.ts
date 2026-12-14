import assert from "node:assert/strict";
import test from "node:test";
import type { Kysely } from "kysely";
import type { Database } from "../../lib/db/types";
import { updateStudioVideoCategories } from "../../lib/studio/content/categories";

function fixture() {
  const writes: Array<{ table: string; value: unknown }> = [];
  const filters: unknown[][] = [];
  const trx = {
    selectFrom(table: string) {
      const query = {
        select() {
          return query;
        },
        innerJoin() {
          return query;
        },
        where(...args: unknown[]) {
          filters.push(args);
          return query;
        },
        orderBy() {
          return query;
        },
        forUpdate() {
          return query;
        },
        async executeTakeFirst() {
          return { id: 10 };
        },
        async executeTakeFirstOrThrow() {
          return { id: 1 };
        },
        async execute() {
          if (table === "videos") return [];
          return table === "academy_subcategories"
            ? [{ id: 1 }, { id: 2 }, { id: 99 }]
            : [{ subcategory_id: 1 }, { subcategory_id: 99 }];
        },
      };
      return query;
    },
    deleteFrom(table: string) {
      const query = {
        where(...args: unknown[]) {
          writes.push({ table, value: args });
          return query;
        },
        async execute() {},
      };
      return query;
    },
    insertInto(table: string) {
      return {
        values(value: unknown) {
          writes.push({ table, value });
          return { async execute() {} };
        },
      };
    },
  };
  const db = {
    transaction: () => ({
      execute: (fn: (value: typeof trx) => unknown) => fn(trx),
    }),
  } as unknown as Kysely<Database>;
  return { db, writes, filters };
}

test("unchanged selection preserves inactive links and timestamps", async () => {
  const { db, writes } = fixture();
  await updateStudioVideoCategories("video", [1, 99, 1], db);
  assert.deepEqual(writes, []);
});

test("category edits remove deselected links and insert new links", async () => {
  const { db, writes, filters } = fixture();
  await updateStudioVideoCategories("video", [2], db);
  assert.deepEqual(writes[1].value, ["subcategory_id", "in", [1, 99]]);
  assert.deepEqual(
    (writes[2].value as Array<{ subcategory_id: number }>).map(
      (row) => row.subcategory_id,
    ),
    [2],
  );
  assert.ok(
    !filters.some((filter) => filter[0] === "academy_categories.is_active"),
  );
});

test("invalid or missing selections cannot write links", async () => {
  const { db, writes } = fixture();
  await assert.rejects(updateStudioVideoCategories("video", [100], db));
  await assert.rejects(updateStudioVideoCategories("video", [-1], db));
  assert.deepEqual(writes, []);
});
