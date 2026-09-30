import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import { PDFDocument } from "pdf-lib";
import { getPrisma } from "../../lib/db/prisma";
import {
  libraryCommentCommand,
  listLibraryComments,
} from "../../lib/library/comments";
import { listLibraryNavigation } from "../../lib/library/navigation";
import {
  cleanupLibrary,
  libraryAccess,
  libraryCatalog,
  libraryCommand,
  libraryFile,
} from "../../lib/library/server";

test("library: uploads, retention, restore, retry, isolation, comments and partial failures", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(
    ["127.0.0.1", "localhost"].includes(url.hostname),
    "Integration fixtures may only run on the local database",
  );
  const db = getPrisma();
  const token = randomUUID();
  const postIds: number[] = [];
  const objects = new Map<string, Uint8Array>();
  let failDelete = false;
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent((request.url ?? "").split("?")[0]);
    if (path.includes("/object/info/")) {
      const key = path
        .split("/object/info/")[1]
        .replace(/^authenticated\//, "");
      const bytes = objects.get(key);
      response.setHeader("Content-Type", "application/json");
      response.statusCode = bytes ? 200 : 404;
      response.end(
        JSON.stringify(
          bytes
            ? {
                name: key,
                size: bytes.length,
                content_type:
                  bytes[0] === 0x89 ? "image/png" : "application/pdf",
                metadata: {},
              }
            : { message: "missing" },
        ),
      );
    } else if (request.method === "DELETE") {
      let body = "";
      for await (const chunk of request) body += chunk;
      if (failDelete) {
        response.statusCode = 503;
        response.end('{"message":"offline"}');
        return;
      }
      const bucket = path.split("/object/")[1];
      for (const key of JSON.parse(body).prefixes)
        objects.delete(`${bucket}/${key}`);
      response.setHeader("Content-Type", "application/json");
      response.end("[]");
    } else {
      const key = path.split("/object/")[1]?.replace(/^authenticated\//, "");
      const bytes = objects.get(key);
      response.statusCode = bytes ? 200 : 404;
      response.end(bytes ? Buffer.from(bytes) : "missing");
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const oldUrl = process.env.SUPABASE_URL;
  const oldKey = process.env.SUPABASE_SECRET_KEY;
  const oldBucket = process.env.SUPABASE_STORAGE_BUCKET;
  process.env.SUPABASE_URL = `http://127.0.0.1:${address.port}`;
  process.env.SUPABASE_SECRET_KEY = "test-only";
  process.env.SUPABASE_STORAGE_BUCKET = "test";
  let categoryId = 0;
  let subId = 0;
  const userId = 2147000000 + Math.floor(Math.random() * 10000);
  try {
    const category = await db.academy_categories.create({
      data: { name: token, slug: token },
    });
    categoryId = category.id;
    const sub = await db.academy_subcategories.create({
      data: { category_id: category.id, name: "Documentos", slug: token },
    });
    subId = sub.id;
    const created = await libraryCommand(
      { action: "create", title: `Library fixture ${token}` },
      userId,
    );
    const id = created.id!;
    postIds.push(id);
    const other = await libraryCommand(
      { action: "create", title: "Other fixture" },
      userId,
    );
    postIds.push(other.id!);
    await libraryCommand(
      {
        action: "save",
        id,
        title: token,
        description: "Testing",
        tags: "searchable",
        subcategoryId: sub.id,
      },
      userId,
    );
    await assert.rejects(
      libraryCommand(
        { action: "publish", id, requestId: randomUUID() },
        userId,
      ),
    );
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const bytes = await pdf.save();
    async function upload(
      kind: "pdf" | "cover",
      content: Uint8Array,
      mime: string,
    ) {
      const uploadId = randomUUID();
      const path = `${token}/${uploadId}`;
      objects.set(`test/${path}`, content);
      await db.academy_library_uploads.create({
        data: {
          id: uploadId,
          post_id: id,
          user_id: userId,
          kind,
          path,
          bucket: "test",
          mime,
          bytes: content.length,
          name: kind === "pdf" ? "test.pdf" : "cover.png",
        },
      });
      await libraryCommand({ action: "complete", id, uploadId }, userId);
      return uploadId;
    }
    const v1 = await upload("pdf", bytes, "application/pdf");
    await libraryCommand({ action: "complete", id, uploadId: v1 }, userId);
    assert.equal(
      await db.academy_library_versions.count({ where: { post_id: id } }),
      1,
    );
    const cover = Buffer.from("89504e470d0a1a0a00000000", "hex");
    await upload("cover", cover, "image/png");
    await libraryCommand(
      { action: "publish", id, requestId: randomUUID() },
      userId,
    );
    assert.ok(await libraryFile(id));
    assert.equal(
      (await listLibraryNavigation())
        .find((folder) => folder.id === category.id)
        ?.subcategories.find((item) => item.id === sub.id)?.count,
      1,
    );
    // Product-private documents allow signed-in direct access without discovery.
    const visibilityRequest = randomUUID();
    const unlist = {
      action: "visibility" as const,
      id,
      privacy: "private" as const,
      requestId: visibilityRequest,
    };
    await libraryCommand(unlist, userId);
    await libraryCommand(unlist, userId);
    await assert.rejects(
      libraryCommand({ ...unlist, privacy: "public" }, userId),
      /Solicitação já utilizada/,
    );
    assert.ok(await libraryFile(id));
    assert.equal(
      (await listLibraryNavigation()).find(
        (folder) => folder.id === category.id,
      )?.subcategories.length,
      0,
    );
    const unlistedCatalog = await libraryCatalog({ category: category.id });
    assert.equal(
      unlistedCatalog.files.some((file) => file.id === id),
      false,
    );
    assert.equal(
      unlistedCatalog.folders.find((folder) => folder.id === category.id)
        ?.count,
      0,
    );
    const studioUnlisted = await libraryCatalog(
      {
        studioFilters: {
          name: token,
          categoryIds: [],
          visibility: ["private"],
          from: "",
          to: "",
        },
      },
      true,
    );
    assert.equal(
      studioUnlisted.files.some((file) => file.id === id),
      true,
    );
    await libraryCommentCommand(id, userId, false, {
      action: "comment",
      text: "Unlisted access",
      parentId: null,
    });
    await libraryCommand(
      {
        action: "visibility",
        id,
        privacy: "unlisted",
        requestId: randomUUID(),
      },
      userId,
    );
    assert.equal(await libraryFile(id), null);
    assert.ok(await libraryFile(id, true));
    assert.ok(await libraryFile(id, false, true));
    await assert.rejects(
      libraryAccess(id, "pdf", false, undefined, true),
      /Arquivo não disponível/,
    );
    await assert.rejects(
      libraryAccess(id, "cover", false),
      /Arquivo não disponível/,
    );
    await assert.rejects(
      libraryCommentCommand(id, userId, false, {
        action: "comment",
        text: "Blocked",
        parentId: null,
      }),
      /Arquivo não disponível/,
    );
    await libraryCommand(
      { action: "visibility", id, privacy: "public", requestId: randomUUID() },
      userId,
    );
    assert.equal(
      (await libraryCatalog({ category: category.id })).files.some(
        (file) => file.id === id,
      ),
      true,
    );
    await db.academy_library_comments.deleteMany({
      where: { post_id: id, text: "Unlisted access" },
    });
    const v2 = await upload("pdf", bytes, "application/pdf");
    const v3 = await upload("pdf", bytes, "application/pdf");
    const restoreId = randomUUID();
    await libraryCommand(
      { action: "restore", id, versionId: v1, requestId: restoreId },
      userId,
    );
    await libraryCommand(
      { action: "restore", id, versionId: v1, requestId: restoreId },
      userId,
    );
    assert.equal(
      await db.academy_library_events.count({ where: { id: restoreId } }),
      1,
    );
    failDelete = true;
    const v4 = await upload("pdf", bytes, "application/pdf");
    const ready = await db.academy_library_versions.findMany({
      where: { post_id: id, status: "ready" },
    });
    assert.deepEqual(new Set(ready.map((v) => v.id)), new Set([v1, v3, v4]));
    assert.equal(
      (
        await db.academy_library_versions.findUniqueOrThrow({
          where: { id: v2 },
        })
      ).status,
      "deleting",
    );
    failDelete = false;
    await cleanupLibrary();
    assert.equal(
      (
        await db.academy_library_versions.findUniqueOrThrow({
          where: { id: v2 },
        })
      ).status,
      "deleted",
    );
    await assert.rejects(
      libraryCommand(
        {
          action: "restore",
          id: other.id!,
          versionId: v1,
          requestId: randomUUID(),
        },
        userId,
      ),
    );
    await assert.rejects(
      upload("pdf", new TextEncoder().encode("not a pdf"), "application/pdf"),
    );
    assert.equal((await libraryFile(id))?.version?.id, v4);
    await libraryCommentCommand(id, userId, false, {
      action: "comment",
      text: "Useful document",
      parentId: null,
    });
    const root = await db.academy_library_comments.findFirstOrThrow({
      where: { post_id: id },
    });
    await libraryCommentCommand(id, userId, false, {
      action: "comment",
      text: "Reply",
      parentId: root.id,
    });
    await libraryCommentCommand(id, userId, false, {
      action: "react",
      commentId: root.id,
      reaction: "like",
    });
    await libraryCommentCommand(id, userId, true, {
      action: "pin",
      commentId: root.id,
      value: true,
    });
    assert.equal(
      (await listLibraryComments(id, userId, false)).comments.length,
      2,
    );
    await assert.rejects(
      libraryCommentCommand(id, userId, false, {
        action: "hide",
        commentId: root.id,
        value: true,
      }),
    );
    await libraryCommentCommand(id, userId, true, {
      action: "hide",
      commentId: root.id,
      value: true,
    });
    assert.equal(
      (await listLibraryComments(id, userId, false)).comments.length,
      0,
    );
    await libraryCommentCommand(id, userId, true, {
      action: "hide",
      commentId: root.id,
      value: false,
    });
    assert.equal(
      (await libraryCatalog({ category: categoryId, q: "searchable" })).total,
      1,
    );
    await libraryCommand(
      { action: "restore", id, versionId: v1, requestId: randomUUID() },
      userId,
    );
    assert.equal(
      (await listLibraryComments(id, userId, false)).comments.length,
      2,
    );
    const beforeRemoval = await libraryFile(id, true);
    await assert.rejects(
      libraryCommand(
        {
          action: "remove-version",
          id,
          versionId: beforeRemoval!.version!.id,
          requestId: randomUUID(),
        },
        userId,
      ),
      /Troque a versão em uso/,
    );
    const oldVersion = await db.academy_library_versions.findFirstOrThrow({
      where: {
        post_id: id,
        status: "ready",
        id: { not: beforeRemoval!.version!.id },
      },
    });
    const removeVersion = {
      action: "remove-version" as const,
      id,
      versionId: oldVersion.id,
      requestId: randomUUID(),
    };
    await libraryCommand(removeVersion, userId);
    await libraryCommand(removeVersion, userId);
    assert.ok(objects.has(`${oldVersion.bucket}/${oldVersion.path}`));
    assert.equal(
      (
        await db.academy_library_versions.findUniqueOrThrow({
          where: { id: oldVersion.id },
        })
      ).status,
      "removed",
    );
    assert.equal(
      (await libraryFile(id, true))!.version!.id,
      beforeRemoval!.version!.id,
    );
    await assert.rejects(
      libraryCommand(
        {
          action: "restore",
          id,
          versionId: oldVersion.id,
          requestId: randomUUID(),
        },
        userId,
      ),
      /Versão indisponível/,
    );
    await libraryCommand(
      { action: "archive", id, requestId: randomUUID() },
      userId,
    );
    assert.equal(await libraryFile(id), null);
    const pendingId = randomUUID();
    const pendingPath = `${token}/${pendingId}`;
    await db.academy_library_uploads.create({
      data: {
        id: pendingId,
        post_id: id,
        user_id: userId,
        kind: "pdf",
        bucket: "test",
        path: pendingPath,
        name: "pending.pdf",
        mime: "application/pdf",
        bytes: bytes.length,
      },
    });
    const deletion = { action: "delete" as const, id, requestId: randomUUID() };
    const retainedObjects = [...objects.keys()];
    const cleanupCount = await db.academy_library_cleanup.count();
    await libraryCommand(deletion, userId);
    assert.equal(await libraryFile(id, true), null);
    assert.equal(
      (await libraryCatalog({}, true)).files.some((file) => file.id === id),
      false,
    );
    assert.ok(
      (await db.pt_posts.findUniqueOrThrow({ where: { id } }))
        .library_deleted_at,
    );
    await assert.rejects(
      libraryCommand(
        { action: "unarchive", id, requestId: randomUUID() },
        userId,
      ),
      /Arquivo não encontrado/,
    );
    await assert.rejects(
      libraryCommand({ action: "complete", id, uploadId: pendingId }, userId),
    );
    await assert.rejects(
      libraryAccess(id, "pdf", true),
      /Arquivo não disponível/,
    );
    assert.equal(await db.academy_library_cleanup.count(), cleanupCount);
    assert.equal(
      await db.academy_library_cleanup.findUnique({
        where: { path: pendingPath },
      }),
      null,
    );
    await libraryCommand(deletion, userId);
    assert.equal(
      await db.academy_library_events.count({
        where: { post_id: id, action: "delete" },
      }),
      1,
    );
    // Simulate a previously authorized upload finishing after deletion.
    objects.set(`test/${pendingPath}`, bytes);
    failDelete = false;
    await cleanupLibrary();
    assert.ok(objects.has(`test/${pendingPath}`));
    for (const key of retainedObjects) assert.ok(objects.has(key));
    // Even a legacy queued deletion must preserve an excluded document's objects.
    await db.academy_library_cleanup.create({
      data: { id: randomUUID(), bucket: "test", path: pendingPath },
    });
    await cleanupLibrary();
    assert.ok(objects.has(`test/${pendingPath}`));
    const audit = await db.academy_content_events.findMany({
      where: { content_type: "file", content_id: id },
    });
    assert.equal(audit.filter((e) => e.action === "delete").length, 1);
    assert.ok(audit.some((e) => e.action === "complete"));
    assert.ok(audit.some((e) => e.action === "restore"));
    assert.ok(audit.some((e) => e.action === "storage-cleanup"));
  } finally {
    await db.academy_content_events.deleteMany({
      where: { content_type: "file", content_id: { in: postIds } },
    });
    const comments = await db.academy_library_comments.findMany({
      where: { post_id: { in: postIds } },
      select: { id: true },
    });
    await db.academy_library_comment_reactions.deleteMany({
      where: { comment_id: { in: comments.map((c) => c.id) } },
    });
    await db.academy_library_comment_pins.deleteMany({
      where: { post_id: { in: postIds } },
    });
    await db.academy_library_comments.deleteMany({
      where: { post_id: { in: postIds } },
    });
    await db.academy_library_comment_quota.deleteMany({
      where: { user_id: userId },
    });
    await db.academy_library_cleanup.deleteMany({
      where: { path: { startsWith: token } },
    });
    await db.academy_library_events.deleteMany({
      where: { post_id: { in: postIds } },
    });
    await db.academy_library_versions.deleteMany({
      where: { post_id: { in: postIds } },
    });
    await db.academy_library_uploads.deleteMany({
      where: { post_id: { in: postIds } },
    });
    await db.academy_library_subcategories.deleteMany({
      where: { post_id: { in: postIds } },
    });
    await db.pt_posts.deleteMany({ where: { id: { in: postIds } } });
    if (subId) await db.academy_subcategories.delete({ where: { id: subId } });
    if (categoryId)
      await db.academy_categories.delete({ where: { id: categoryId } });
    process.env.SUPABASE_URL = oldUrl;
    process.env.SUPABASE_SECRET_KEY = oldKey;
    process.env.SUPABASE_STORAGE_BUCKET = oldBucket;
    server.close();
    await db.$disconnect();
  }
});
