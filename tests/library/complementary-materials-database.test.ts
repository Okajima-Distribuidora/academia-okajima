import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { getPrisma } from "../../lib/db/prisma";
import { listHomeMaterialSections } from "../../lib/home/materials";
import { listComplementaryMaterials } from "../../lib/library/complementary-materials";

test("complementary materials enforce publication, matching classification, active version ownership and deduplication", {
  skip: process.env.LIBRARY_TEST_DATABASE !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(
    ["localhost", "127.0.0.1"].includes(url.hostname) &&
      url.pathname === "/academia_local",
    "Only the local fixture database is allowed",
  );
  const db = getPrisma();
  const rollback = new Error("rollback complementary material fixtures");
  let categoryId = 0;
  try {
    await assert.rejects(
      db.$transaction(
        async (tx) => {
          const category = await tx.academy_categories.create({
            data: { name: "Material test", slug: randomUUID() },
          });
          categoryId = category.id;
          const disabledCategory = await tx.academy_categories.create({
            data: { name: "Disabled", slug: randomUUID(), is_active: false },
          });
          const unrelatedCategory = await tx.academy_categories.create({
            data: { name: "Unrelated", slug: randomUUID() },
          });
          const subs: { id: number }[] = [];
          for (const [name, category_id, is_active] of [
            ["A", category.id, true],
            ["B", category.id, true],
            ["Other", category.id, true],
            ["Inactive", category.id, false],
            ["Inactive category", disabledCategory.id, true],
            ["Unrelated", unrelatedCategory.id, true],
          ] as const) {
            subs.push(
              await tx.academy_subcategories.create({
                data: { name, category_id, is_active, slug: randomUUID() },
              }),
            );
          }
          async function material(
            options: {
              privacy?: "public" | "private" | "unlisted";
              active?: number;
              status?: string;
              archived?: boolean;
              deleted?: boolean;
              emptyTitle?: boolean;
              links?: number[];
              date?: string;
            } = {},
          ) {
            const post = await tx.pt_posts.create({
              data: {
                title: options.emptyTitle ? " " : "Material &amp; apoio",
                active: options.active ?? 1,
                library_privacy: options.privacy ?? "public",
                library_archived_at: options.archived ? new Date() : null,
                library_deleted_at: options.deleted ? new Date() : null,
                library_document_at: new Date(options.date ?? "2026-01-01"),
              },
            });
            const version = await tx.academy_library_versions.create({
              data: {
                id: randomUUID(),
                post_id: post.id,
                number: 1,
                bucket: "fixture",
                path: randomUUID(),
                name: "guide.pdf",
                mime: "application/pdf",
                bytes: 1024,
                checksum: "fixture",
                user_id: 1,
                status: options.status ?? "ready",
              },
            });
            await tx.pt_posts.update({
              where: { id: post.id },
              data: { library_version_id: version.id },
            });
            await tx.academy_library_subcategories.createMany({
              data: (options.links ?? [subs[0].id]).map((subcategory_id) => ({
                post_id: post.id,
                subcategory_id,
              })),
            });
            return { post, version };
          }
          const multi = await material({ links: [subs[0].id, subs[1].id] });
          const newer = await material({ date: "2026-01-02" });
          await material({ privacy: "private" });
          await material({ privacy: "unlisted" });
          await material({ active: 0 });
          await material({ status: "removed" });
          await material({ archived: true });
          await material({ deleted: true });
          await material({ emptyTitle: true });
          const sameCategory = await material({ links: [subs[2].id] });
          await material({ links: [subs[3].id] });
          await material({ links: [subs[4].id] });
          const unrelated = await material({ links: [subs[5].id] });
          const foreignVersion = await material();
          await tx.pt_posts.update({
            where: { id: foreignVersion.post.id },
            data: { library_version_id: multi.version.id },
          });
          const missingVersion = await material();
          await tx.pt_posts.update({
            where: { id: missingVersion.post.id },
            data: { library_version_id: null },
          });
          const deletedVersion = await material();
          await tx.academy_library_versions.update({
            where: { id: deletedVersion.version.id },
            data: { deleted_at: new Date() },
          });
          await tx.academy_subcategories.update({
            where: { id: subs[2].id },
            data: { sort_order: -1 },
          });

          const homeSections = await listHomeMaterialSections(tx);
          const fixtureSections = homeSections.filter(
            (section) => section.categoryId === category.id,
          );
          assert.deepEqual(
            fixtureSections.map((section) => ({
              subcategory: section.subcategoryId,
              ids: section.materials.map((item) => item.id),
            })),
            [
              { subcategory: subs[2].id, ids: [sameCategory.post.id] },
              { subcategory: subs[0].id, ids: [newer.post.id, multi.post.id] },
              { subcategory: subs[1].id, ids: [multi.post.id] },
            ],
          );
          assert.equal(
            fixtureSections[1].materials[0].title,
            "Material & apoio",
          );
          assert.ok(
            !homeSections.some(
              (section) => section.categoryId === disabledCategory.id,
            ),
          );

          const rows = await listComplementaryMaterials(
            {
              subcategoryIds: [
                subs[0].id,
                subs[1].id,
                subs[0].id,
                subs[3].id,
                subs[4].id,
              ],
            },
            tx,
          );
          assert.deepEqual(
            rows.map((row) => row.id),
            [newer.post.id, multi.post.id],
          );
          assert.equal(rows[0].title, "Material & apoio");
          assert.equal(rows[0].bytes, 1024);
          assert.equal(rows[0].cover, false);
          const byCategory = await listComplementaryMaterials(
            { categoryIds: [category.id, category.id] },
            tx,
          );
          assert.deepEqual(
            byCategory.map((row) => row.id),
            [newer.post.id, sameCategory.post.id, multi.post.id],
          );
          const byEither = await listComplementaryMaterials(
            {
              categoryIds: [unrelatedCategory.id],
              subcategoryIds: [subs[0].id],
            },
            tx,
          );
          assert.deepEqual(
            byEither.map((row) => row.id),
            [newer.post.id, unrelated.post.id, multi.post.id],
          );
          assert.deepEqual(await listComplementaryMaterials({}, tx), []);
          assert.deepEqual(
            await listComplementaryMaterials(
              {
                categoryIds: [0, -1, Number.NaN],
                subcategoryIds: [0, -1, Number.NaN],
              },
              tx,
            ),
            [],
          );
          throw rollback;
        },
        { timeout: 30_000 },
      ),
      (error) => error === rollback,
    );
    assert.equal(
      await db.academy_categories.count({ where: { id: categoryId } }),
      0,
    );
  } finally {
    await db.$disconnect();
  }
});
