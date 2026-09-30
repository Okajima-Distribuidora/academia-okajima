import assert from "node:assert/strict";
import test from "node:test";
import type { Kysely } from "kysely";
import type { Database } from "../../lib/db/types";
import { moveStudioVideoSubcategory } from "../../lib/studio/content/categories";

function fixture(
  options: {
    links?: number[];
    available?: number[];
    isShort?: number;
    failInsert?: boolean;
  } = {},
) {
  let persisted = new Set(options.links ?? [1, 3]);
  const events: Array<{ action: string }> = [];
  const db = {
    transaction: () => ({
      execute: async (run: (trx: unknown) => Promise<unknown>) => {
        const working = new Set(persisted);
        const pendingEvents: Array<{ action: string }> = [];
        const trx = {
          selectFrom(table: string) {
            const filters: unknown[][] = [];
            const query = {
              select() {
                return query;
              },
              where(...args: unknown[]) {
                filters.push(args);
                return query;
              },
              forUpdate() {
                return query;
              },
              orderBy() {
                return query;
              },
              async executeTakeFirst() {
                return table === "videos"
                  ? { id: 10, is_short: options.isShort ?? 0 }
                  : undefined;
              },
              async execute() {
                if (table === "academy_subcategories") {
                  const requested = filters.find(
                    (filter) => filter[0] === "id" && filter[1] === "in",
                  )?.[2] as number[];
                  return (options.available ?? [1, 2, 3])
                    .filter((id) => requested.includes(id))
                    .map((id) => ({ id }));
                }
                if (table === "academy_video_subcategories") {
                  const requested = filters.find(
                    (filter) =>
                      filter[0] === "subcategory_id" && filter[1] === "in",
                  )?.[2] as number[] | undefined;
                  return [...working]
                    .filter((id) => !requested || requested.includes(id))
                    .map((subcategory_id) => ({ subcategory_id }));
                }
                return [];
              },
            };
            return query;
          },
          insertInto(table: string) {
            return {
              values(value: { subcategory_id?: number; action?: string }) {
                return {
                  async execute() {
                    if (table === "academy_video_subcategories") {
                      if (options.failInsert) throw new Error("Insert failed");
                      working.add(value.subcategory_id as number);
                    } else if (table === "academy_content_events") {
                      pendingEvents.push({ action: value.action as string });
                    }
                  },
                };
              },
            };
          },
          deleteFrom() {
            const filters: unknown[][] = [];
            const query = {
              where(...args: unknown[]) {
                filters.push(args);
                return query;
              },
              async execute() {
                const sourceId = filters.find(
                  (filter) => filter[0] === "subcategory_id",
                )?.[2] as number;
                working.delete(sourceId);
              },
            };
            return query;
          },
        };
        const result = await run(trx);
        persisted = working;
        events.push(...pendingEvents);
        return result;
      },
    }),
  } as unknown as Kysely<Database>;
  return {
    db,
    links: () => [...persisted].sort(),
    events,
  };
}

const move = {
  publicId: "video-123",
  sourceId: 1,
  destinationId: 2,
  type: "videos" as const,
};

test("moves one link without changing other categories and retries idempotently", async () => {
  const data = fixture();
  assert.deepEqual(await moveStudioVideoSubcategory(6, move, 7, data.db), {
    changed: true,
  });
  assert.deepEqual(data.links(), [2, 3]);
  assert.deepEqual(
    data.events.map((event) => event.action),
    ["categories:move"],
  );
  assert.deepEqual(await moveStudioVideoSubcategory(6, move, 7, data.db), {
    changed: false,
  });
  assert.deepEqual(data.links(), [2, 3]);
  assert.equal(data.events.length, 1);
});

test("removes the source when the destination was already linked", async () => {
  const data = fixture({ links: [1, 2, 3] });
  assert.deepEqual(await moveStudioVideoSubcategory(6, move, 7, data.db), {
    changed: true,
  });
  assert.deepEqual(data.links(), [2, 3]);
});

test("rejects stale, cross-category and wrong-content moves", async () => {
  const stale = fixture({ links: [3] });
  await assert.rejects(
    moveStudioVideoSubcategory(6, move, 7, stale.db),
    /origem/,
  );
  assert.deepEqual(stale.links(), [3]);
  const crossCategory = fixture({ available: [1, 3] });
  await assert.rejects(
    moveStudioVideoSubcategory(6, move, 7, crossCategory.db),
    /categoria atual/,
  );
  assert.deepEqual(crossCategory.links(), [1, 3]);
  const short = fixture({ isShort: 1 });
  await assert.rejects(moveStudioVideoSubcategory(6, move, 7, short.db), /aba/);
  assert.deepEqual(short.links(), [1, 3]);
});

test("failed insertion rolls back the move and leaves it retryable", async () => {
  const data = fixture({ failInsert: true });
  await assert.rejects(
    moveStudioVideoSubcategory(6, move, 7, data.db),
    /Insert failed/,
  );
  assert.deepEqual(data.links(), [1, 3]);
  assert.deepEqual(data.events, []);
});
