import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { getPrisma } from "../../lib/db/prisma";
import { libraryCatalog } from "../../lib/library/server";
import { emptyLibraryFilters } from "../../lib/library/studio-filters";

test("catálogo local: filtra antes de paginar, ordena por data/ID e limita página", {
  skip: process.env.LIBRARY_TEST_DATABASE !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/academia_local");
  const db = getPrisma();
  const prefix = `library-filter-test-${randomUUID()}`;
  const ids: number[] = [];
  const sub = await db.academy_subcategories.findFirst({
    where: { is_active: true },
  });
  try {
    for (let i = 0; i < 26; i++) {
      const post = await db.pt_posts.create({
        data: {
          title: `${prefix}-${i}`,
          description: "outro termo",
          active: i < 20 ? 0 : 1,
          library_privacy: i < 20 ? "unlisted" : "public",
          library_archived_at: i === 25 ? new Date() : null,
          library_created_at: new Date("2026-09-23T13:00:00Z"),
        },
        select: { id: true },
      });
      ids.push(post.id);
      if (sub)
        await db.academy_library_subcategories.create({
          data: { post_id: post.id, subcategory_id: sub.id },
        });
    }
    const filters = { ...emptyLibraryFilters, name: prefix };
    const first = await libraryCatalog({ studioFilters: filters }, true);
    assert.equal(first.total, 26);
    assert.deepEqual(
      first.files.map((f) => f.id),
      ids.toReversed().slice(0, 21),
    );
    const last = await libraryCatalog(
      { studioFilters: filters, page: 999 },
      true,
    );
    assert.equal(last.page, 2);
    assert.equal(last.files.length, 5);
    const published = await libraryCatalog(
      { studioFilters: { ...filters, visibility: ["public"] } },
      true,
    );
    assert.equal(published.total, 5);
    const draft = await libraryCatalog(
      {
        studioFilters: {
          ...filters,
          visibility: ["unlisted"],
          from: "2026-09-23",
          to: "2026-09-23",
          categoryIds: sub ? [sub.category_id] : [],
        },
      },
      true,
    );
    assert.equal(draft.total, 20);
    const outside = await libraryCatalog(
      { studioFilters: { ...filters, from: "2026-09-24" } },
      true,
    );
    assert.equal(outside.total, 0);
    assert.equal(outside.page, 1);
  } finally {
    await db.academy_library_subcategories.deleteMany({
      where: { post_id: { in: ids } },
    });
    await db.pt_posts.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  }
});
