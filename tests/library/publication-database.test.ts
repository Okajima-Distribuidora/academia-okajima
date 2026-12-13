import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { getPrisma } from "../../lib/db/prisma";
import { listLibraryNavigation } from "../../lib/library/navigation";
import {
  libraryCatalog,
  libraryCommand,
  libraryFile,
} from "../../lib/library/server";

test("legacy public files retain history, report missing classification and recover through active classification", {
  skip: process.env.LIBRARY_TEST_DATABASE !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/academia_local");
  const db = getPrisma();
  const prefix = `publication-${randomUUID()}`;
  const publishedAt = new Date("2026-09-20T12:00:00Z");
  const category = await db.academy_categories.create({
    data: { name: prefix, slug: prefix },
  });
  let id: number | undefined;
  try {
    const sub = await db.academy_subcategories.create({
      data: { category_id: category.id, name: prefix, slug: prefix },
    });
    const inactive = await db.academy_subcategories.create({
      data: {
        category_id: category.id,
        name: `${prefix}-inactive`,
        slug: `${prefix}-inactive`,
        is_active: false,
      },
    });
    const post = await db.pt_posts.create({
      data: {
        title: prefix,
        active: 1,
        library_privacy: "public",
        library_published_at: publishedAt,
      },
    });
    id = post.id;
    const version = await db.academy_library_versions.create({
      data: {
        id: randomUUID(),
        post_id: id,
        number: 1,
        bucket: "test",
        path: prefix,
        name: "test.pdf",
        mime: "application/pdf",
        bytes: 100,
        checksum: "fixture",
        user_id: 1,
      },
    });
    await db.pt_posts.update({
      where: { id },
      data: { library_version_id: version.id },
    });
    const catalog = () => libraryCatalog({ q: prefix }, true);
    assert.deepEqual((await catalog()).files[0].publicationIssues, [
      "classification",
    ]);
    assert.equal((await libraryCatalog({ q: prefix })).total, 0);
    const save = (subcategoryIds: number[]) =>
      libraryCommand(
        {
          action: "save",
          id: id!,
          title: prefix,
          description: "",
          tags: "",
          subcategoryIds,
        },
        1,
      );
    await assert.rejects(save([inactive.id]), /ativas/);
    assert.equal(
      await db.academy_library_subcategories.count({ where: { post_id: id } }),
      0,
    );
    await assert.rejects(
      libraryCommand({ action: "publish", id, requestId: randomUUID() }, 1),
      /subcategoria/,
    );
    await save([sub.id, inactive.id]);
    await save([sub.id, inactive.id]);
    assert.deepEqual((await catalog()).files[0].publicationIssues, []);
    assert.equal((await libraryCatalog({ q: prefix })).total, 1);
    const folders = (await catalog()).folders;
    const folder = folders.find((f) => f.id === category.id)!;
    assert.equal(folder.count, 1);
    assert.equal(
      folder.subcategories.find((s) => s.id === inactive.id)!.count,
      0,
    );
    assert.equal(
      (await listLibraryNavigation()).find((f) => f.id === category.id)!.count,
      1,
    );
    assert.equal(
      (
        await db.pt_posts.findUniqueOrThrow({ where: { id } })
      ).library_published_at?.toISOString(),
      publishedAt.toISOString(),
    );
    await db.pt_posts.update({ where: { id }, data: { title: "   " } });
    assert.equal((await libraryCatalog({ subcategory: sub.id })).total, 0);
    assert.equal(await libraryFile(id), null);
    assert.equal(
      (await listLibraryNavigation()).find((f) => f.id === category.id)!.count,
      0,
    );
    await db.pt_posts.update({ where: { id }, data: { title: prefix } });
    await db.academy_categories.update({
      where: { id: category.id },
      data: { is_active: false },
    });
    assert.deepEqual((await catalog()).files[0].publicationIssues, [
      "classification",
    ]);
    assert.equal(
      (await catalog()).folders.find((f) => f.id === category.id)!.count,
      0,
    );
    assert.equal((await libraryCatalog({ q: prefix })).total, 0);
  } finally {
    if (id) {
      await db.academy_content_events.deleteMany({
        where: { content_type: "file", content_id: id },
      });
      await db.academy_library_events.deleteMany({ where: { post_id: id } });
      await db.academy_library_subcategories.deleteMany({
        where: { post_id: id },
      });
      await db.academy_library_versions.deleteMany({ where: { post_id: id } });
      await db.pt_posts.delete({ where: { id } });
    }
    await db.academy_categories.delete({ where: { id: category.id } });
    await db.$disconnect();
  }
});
