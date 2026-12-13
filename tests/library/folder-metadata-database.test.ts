import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { getPrisma } from "../../lib/db/prisma";
import { libraryCatalog } from "../../lib/library/server";

test("folder metadata deduplicates classifications, uses only current public PDFs, and ignores search/pagination", {
  skip: process.env.LIBRARY_TEST_DATABASE !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/academia_local");
  const db = getPrisma();
  const token = `folder-metadata-${randomUUID()}`;
  const ids: number[] = [];
  const category = await db.academy_categories.create({
    data: {
      name: token,
      slug: token,
      updated_at: new Date("2026-09-01T12:00:00Z"),
    },
  });
  try {
    const subcategories: { id: number }[] = [];
    for (let index = 0; index < 3; index++)
      subcategories.push(
        await db.academy_subcategories.create({
          data: {
            category_id: category.id,
            name: `${token}-${index}`,
            slug: `${token}-${index}`,
            updated_at: new Date(`2026-09-0${index + 2}T12:00:00Z`),
          },
        }),
      );
    async function createFile(
      bytes: number,
      subIds: number[],
      privacy: "public" | "private" = "public",
    ) {
      const post = await db.pt_posts.create({
        data: {
          title: `${token}-${ids.length}`,
          active: 1,
          library_privacy: privacy,
          library_updated_at: new Date(
            privacy === "private"
              ? "2026-09-20T12:00:00Z"
              : "2026-09-05T12:00:00Z",
          ),
          library_document_at: new Date("2026-09-01T12:00:00Z"),
        },
      });
      ids.push(post.id);
      for (const number of [1, 2]) {
        const version = await db.academy_library_versions.create({
          data: {
            id: randomUUID(),
            post_id: post.id,
            number,
            bucket: "test",
            path: `${token}/${post.id}/${number}`,
            name: "fixture.pdf",
            mime: "application/pdf",
            bytes: number === 2 ? bytes : 999999,
            checksum: "fixture",
            user_id: 1,
          },
        });
        if (number === 2)
          await db.pt_posts.update({
            where: { id: post.id },
            data: { library_version_id: version.id },
          });
      }
      await db.academy_library_subcategories.createMany({
        data: subIds.map((subcategory_id) => ({
          post_id: post.id,
          subcategory_id,
        })),
      });
      return post.id;
    }
    await createFile(2048, [subcategories[0].id, subcategories[1].id]);
    await createFile(512, [subcategories[1].id]);
    await createFile(99999, [subcategories[0].id], "private");
    const catalog = await libraryCatalog();
    const folder = catalog.folders.find((f) => f.id === category.id)!;
    assert.equal(folder.count, 2);
    assert.equal(folder.bytes, 2560);
    assert.equal(folder.modifiedAt, "2026-09-05T12:00:00.000Z");
    assert.equal(
      folder.subcategories.find((s) => s.id === subcategories[0].id)!.bytes,
      2048,
    );
    assert.equal(
      folder.subcategories.find((s) => s.id === subcategories[1].id)!.bytes,
      2560,
    );
    const empty = folder.subcategories.find(
      (s) => s.id === subcategories[2].id,
    )!;
    assert.equal(empty.count, 0);
    assert.equal(empty.bytes, 0);
    assert.equal(empty.modifiedAt, "2026-09-04T12:00:00.000Z");
    for (const filters of [
      { q: "no matching document", page: 999 },
      { subcategory: subcategories[0].id, q: `${token}-0`, page: 1 },
    ]) {
      assert.deepEqual(
        (await libraryCatalog(filters)).folders.find(
          (f) => f.id === category.id,
        ),
        folder,
      );
      assert.deepEqual(
        (await libraryCatalog(filters, true)).folders.find(
          (f) => f.id === category.id,
        ),
        folder,
      );
    }
    await db.academy_subcategories.update({
      where: { id: subcategories[2].id },
      data: {
        name: `${token}-renamed`,
        updated_at: new Date("2026-09-10T12:00:00Z"),
      },
    });
    const edited = (await libraryCatalog()).folders.find(
      (f) => f.id === category.id,
    )!;
    assert.equal(edited.modifiedAt, "2026-09-10T12:00:00.000Z");
    assert.equal(edited.bytes, 2560);
  } finally {
    await db.academy_library_subcategories.deleteMany({
      where: { post_id: { in: ids } },
    });
    await db.academy_library_versions.deleteMany({
      where: { post_id: { in: ids } },
    });
    await db.pt_posts.deleteMany({ where: { id: { in: ids } } });
    await db.academy_categories.delete({ where: { id: category.id } });
    await db.$disconnect();
  }
});
