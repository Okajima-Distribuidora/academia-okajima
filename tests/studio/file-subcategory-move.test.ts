import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "../../lib/generated/prisma/client";
import { moveStudioFileSubcategory } from "../../lib/studio/categories/move-file";

const move = { fileId: 13, sourceId: 1, destinationId: 2 };

function fixture(
  options: {
    links?: number[];
    subcategories?: number[];
    deleted?: boolean;
    failDelete?: boolean;
  } = {},
) {
  let persisted = new Set(options.links ?? [1, 3]);
  const events: string[] = [];
  const prisma = {
    async $transaction(run: (tx: unknown) => Promise<unknown>) {
      const working = new Set(persisted);
      const pending: string[] = [];
      let rawCalls = 0;
      const tx = {
        async $queryRaw() {
          rawCalls += 1;
          return rawCalls === 1
            ? [{ id: 13 }]
            : (options.subcategories ?? [1, 2, 3])
                .filter(
                  (id) => id === move.sourceId || id === move.destinationId,
                )
                .map((id) => ({ id }));
        },
        pt_posts: {
          async findUnique() {
            return options.deleted
              ? { id: 13, library_deleted_at: new Date() }
              : { id: 13, library_deleted_at: null, title: "PDF" };
          },
        },
        academy_library_subcategories: {
          async findMany(args: {
            where: { subcategory_id?: { in: number[] } };
          }) {
            const ids = args.where.subcategory_id?.in;
            return [...working]
              .filter((id) => !ids || ids.includes(id))
              .map((subcategory_id) => ({ subcategory_id }));
          },
          async create(args: { data: { subcategory_id: number } }) {
            working.add(args.data.subcategory_id);
          },
          async delete(args: {
            where: { post_id_subcategory_id: { subcategory_id: number } };
          }) {
            if (options.failDelete) throw new Error("Delete failed");
            working.delete(args.where.post_id_subcategory_id.subcategory_id);
          },
        },
        academy_library_versions: {
          async findMany() {
            return [];
          },
        },
        academy_library_uploads: {
          async findMany() {
            return [];
          },
        },
        academy_content_events: {
          async create(args: { data: { action: string } }) {
            pending.push(args.data.action);
          },
        },
      };
      const result = await run(tx);
      persisted = working;
      events.push(...pending);
      return result;
    },
  } as unknown as PrismaClient;
  return { prisma, links: () => [...persisted].sort(), events };
}

test("moves a file link and keeps other subcategories, with idempotent retry", async () => {
  const data = fixture();
  assert.deepEqual(await moveStudioFileSubcategory(6, move, 7, data.prisma), {
    changed: true,
  });
  assert.deepEqual(data.links(), [2, 3]);
  assert.deepEqual(data.events, ["categories:move"]);
  assert.deepEqual(await moveStudioFileSubcategory(6, move, 7, data.prisma), {
    changed: false,
  });
  assert.deepEqual(data.links(), [2, 3]);
  assert.equal(data.events.length, 1);
});

test("removes the source when the file already belongs to the destination", async () => {
  const data = fixture({ links: [1, 2, 3] });
  await moveStudioFileSubcategory(6, move, 7, data.prisma);
  assert.deepEqual(data.links(), [2, 3]);
});

test("rejects deleted files, stale links and cross-category destinations", async () => {
  const deleted = fixture({ deleted: true });
  await assert.rejects(
    moveStudioFileSubcategory(6, move, 7, deleted.prisma),
    /não encontrado/,
  );
  const stale = fixture({ links: [3] });
  await assert.rejects(
    moveStudioFileSubcategory(6, move, 7, stale.prisma),
    /origem/,
  );
  const crossCategory = fixture({ subcategories: [1, 3] });
  await assert.rejects(
    moveStudioFileSubcategory(6, move, 7, crossCategory.prisma),
    /categoria atual/,
  );
});

test("rolls back a failed source deletion", async () => {
  const data = fixture({ failDelete: true });
  await assert.rejects(
    moveStudioFileSubcategory(6, move, 7, data.prisma),
    /Delete failed/,
  );
  assert.deepEqual(data.links(), [1, 3]);
  assert.deepEqual(data.events, []);
});
