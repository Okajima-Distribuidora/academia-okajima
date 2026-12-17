import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { getPrisma } from "../../lib/db/prisma";
import { resolveLibraryAccess } from "../../lib/library/server";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test("asset access loads authorization once and overlaps independent lookups", async (t) => {
  const previous = { ...process.env };
  process.env.DATABASE_URL ??= "mysql://test:test@127.0.0.1:3306/academia_ci";
  const originalClient = getPrisma();
  const shared = globalThis as typeof globalThis & {
    academiaPrisma: typeof originalClient;
  };
  const server = createServer((_request, response) => {
    response.setHeader("Content-Type", "application/json");
    response.end(
      JSON.stringify({ signedURL: "/object/sign/test/cover?token=test" }),
    );
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  process.env.SUPABASE_URL = `http://127.0.0.1:${address.port}`;
  process.env.SUPABASE_SECRET_KEY = "test-only-key";
  process.env.SUPABASE_STORAGE_BUCKET = "test";
  const post = {
    id: 7,
    title: "PDF",
    active: 1,
    library_privacy: "public",
    library_version_id: "version-1",
    library_deleted_at: null,
    library_archived_at: null,
    library_cover_bucket: "test",
    library_cover_path: "cover",
  };
  const postResult = deferred<typeof post>();
  const linkResult = deferred<{ subcategory_id: number }[]>();
  const subResult =
    deferred<{ id: number; category_id: number; is_active: boolean }[]>();
  const versionResult = deferred<{
    id: string;
    bucket: string;
    path: string;
  }>();
  const postQuery = t.mock.fn(() => postResult.promise);
  const linkQuery = t.mock.fn(() => linkResult.promise);
  const subQuery = t.mock.fn(() => subResult.promise);
  const versionQuery = t.mock.fn(() => versionResult.promise);
  const categoryQuery = t.mock.fn(async () => [{ id: 3, is_active: true }]);
  shared.academiaPrisma = {
    pt_posts: { findUnique: postQuery },
    academy_library_subcategories: { findMany: linkQuery },
    academy_subcategories: { findMany: subQuery },
    academy_library_versions: { findFirst: versionQuery },
    academy_categories: { findMany: categoryQuery },
  } as unknown as typeof originalClient;
  try {
    const pending = resolveLibraryAccess(7, "cover", true);
    assert.equal(postQuery.mock.callCount(), 1);
    assert.equal(linkQuery.mock.callCount(), 1);
    assert.equal(subQuery.mock.callCount(), 0);
    postResult.resolve(post);
    linkResult.resolve([{ subcategory_id: 15 }]);
    await setImmediate();
    assert.equal(subQuery.mock.callCount(), 1);
    assert.equal(versionQuery.mock.callCount(), 1);
    assert.equal(categoryQuery.mock.callCount(), 0);
    subResult.resolve([{ id: 15, category_id: 3, is_active: true }]);
    versionResult.resolve({ id: "version-1", bucket: "test", path: "pdf" });
    const result = await pending;
    assert.equal(result.versionId, "version-1");
    assert.match(result.url, /\/object\/sign\/test\/cover/);
    assert.equal(postQuery.mock.callCount(), 1);
    assert.equal(linkQuery.mock.callCount(), 1);
    assert.equal(categoryQuery.mock.callCount(), 1);
    // Explicitly requesting the active PDF in Studio also reuses its version.
    const pdf = await resolveLibraryAccess(7, "pdf", true, "version-1");
    assert.equal(pdf.versionId, "version-1");
    assert.equal(versionQuery.mock.callCount(), 2);
    // The same publication checks still apply to members.
    post.active = 0;
    await assert.rejects(
      resolveLibraryAccess(7, "cover", false),
      /Arquivo não disponível/,
    );
  } finally {
    t.mock.restoreAll();
    shared.academiaPrisma = originalClient;
    process.env = previous;
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await originalClient.$disconnect();
  }
});
