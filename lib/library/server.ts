import "server-only";
import { randomUUID } from "node:crypto";
import {
  auditFileChange,
  fileSnapshot,
  recordFileEvent,
} from "@/lib/audit/content";
import { getPrisma } from "@/lib/db/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";
import { decodeLegacyText } from "@/lib/home/catalog";
import type { LibraryCatalog, LibraryCommand, LibraryFile } from "./contracts";
import { recordLibraryDownload } from "./downloads";
import { libraryFolderMetadata } from "./folder-metadata";
import { libraryPublicationIssues } from "./publication";
import { retainedVersionIds, validateUploadMetadata } from "./rules";
import {
  libraryStorage,
  signedLibraryUrl,
  validateStoredFile,
} from "./storage";
import {
  type LibraryStudioFilters,
  type LibraryView,
  libraryPageSize,
  libraryStudioPageSize,
  matchesLibraryFilters,
} from "./studio-filters";

type Tx = Prisma.TransactionClient;
// File audit snapshots and classification are atomic, but several round trips
// from the serverless region can exceed Prisma's five-second default.
const transactionOptions = { maxWait: 10_000, timeout: 30_000 };
const db = () => getPrisma();
async function lockPost(tx: Tx, id: number, allowDeleted = false) {
  await tx.$queryRaw`SELECT id FROM pt_posts WHERE id = ${id} FOR UPDATE`;
  const post = await tx.pt_posts.findUnique({ where: { id } });
  if (!post || (post.library_deleted_at && !allowDeleted))
    throw new Error("Arquivo não encontrado.");
  return post;
}
export async function libraryCatalog(
  filters: {
    category?: number;
    subcategory?: number;
    q?: string;
    titleOnly?: boolean;
    page?: number;
    view?: LibraryView;
    studioFilters?: LibraryStudioFilters;
  } = {},
  studio = false,
): Promise<LibraryCatalog> {
  const [categories, subs, links, posts, versions] = await Promise.all([
    db().academy_categories.findMany({
      where: studio ? {} : { is_active: true },
      orderBy: [{ sort_order: "asc" }, { name: "asc" }],
    }),
    db().academy_subcategories.findMany({
      where: studio ? {} : { is_active: true },
      orderBy: [{ sort_order: "asc" }, { name: "asc" }],
    }),
    db().academy_library_subcategories.findMany(),
    db().pt_posts.findMany({
      where: studio
        ? { library_deleted_at: null }
        : {
            library_deleted_at: null,
            active: 1,
            library_privacy: "public",
            library_archived_at: null,
            library_version_id: { not: null },
          },
      orderBy: [{ library_document_at: "desc" }, { id: "desc" }],
    }),
    db().academy_library_versions.findMany({ where: { status: "ready" } }),
  ]);
  const validSubs = subs.filter((s) =>
    categories.some((c) => c.id === s.category_id),
  );
  const mapped: LibraryFile[] = posts.flatMap((post) => {
    const assigned = validSubs.filter((s) =>
      links.some((l) => l.post_id === post.id && l.subcategory_id === s.id),
    );
    const sub = assigned[0];
    const version = versions.find(
      (v) => v.id === post.library_version_id && v.post_id === post.id,
    );
    if (!studio && (!sub || !version)) return [];
    const category = categories.find((c) => c.id === sub?.category_id);
    const publicationIssues = libraryPublicationIssues({
      title: decodeLegacyText(post.title),
      classified: assigned.some(
        (s) =>
          s.is_active &&
          categories.some((c) => c.id === s.category_id && c.is_active),
      ),
      versionId: version?.id ?? null,
    });
    if (!studio && publicationIssues.length) return [];
    return [
      {
        id: post.id,
        publicationIssues,
        title: decodeLegacyText(post.title),
        description: decodeLegacyText(post.description),
        tags: decodeLegacyText(post.tags),
        active: post.active === 1,
        privacy: post.library_privacy,
        archived: !!post.library_archived_at,
        updatedAt:
          post.library_document_at?.toISOString() ??
          (studio
            ? (post.library_created_at?.toISOString() ??
              (Number(post.time) > 0 && Number(post.time) < 8640000000000
                ? new Date(Number(post.time) * 1000).toISOString()
                : null))
            : null),
        publishedAt: post.library_published_at?.toISOString() ?? null,
        createdAt: post.library_created_at?.toISOString() ?? null,
        modifiedAt:
          post.library_updated_at?.toISOString() ??
          post.library_created_at?.toISOString() ??
          null,
        subcategoryId: sub?.id ?? null,
        subcategoryIds: assigned.map((s) => s.id),
        categoryIds: [...new Set(assigned.map((s) => s.category_id))],
        categoryId: category?.id ?? null,
        categoryName: [
          ...new Set(
            assigned
              .map((s) => categories.find((c) => c.id === s.category_id)?.name)
              .filter(Boolean),
          ),
        ].join(", "),
        subcategoryName: assigned.map((s) => s.name).join(", "),
        cover: !!post.library_cover_path,
        versionId: version?.id ?? null,
        version: version?.number ?? null,
        fileName: version?.name ?? null,
        mime: version?.mime ?? null,
        bytes: version?.bytes ?? 0,
      },
    ];
  });
  if (studio)
    mapped.sort(
      (a, b) =>
        (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "") || b.id - a.id,
    );
  const q = filters.q?.trim().toLocaleLowerCase("pt-BR") ?? "";
  const filtered = mapped.filter(
    (f) =>
      (!studio ||
        !filters.studioFilters ||
        matchesLibraryFilters(f, filters.studioFilters)) &&
      (!filters.category || f.categoryIds?.includes(filters.category)) &&
      (!filters.subcategory ||
        f.subcategoryIds?.includes(filters.subcategory)) &&
      (!q ||
        (filters.titleOnly ? f.title : `${f.title} ${f.description} ${f.tags}`)
          .toLocaleLowerCase("pt-BR")
          .includes(q)),
  );
  const pageSize = studio
    ? libraryStudioPageSize(filters.view)
    : libraryPageSize;
  const requestedPage = Number.isSafeInteger(filters.page)
    ? Math.max(1, filters.page ?? 1)
    : 1;
  const page = Math.min(
    requestedPage,
    Math.max(1, Math.ceil(filtered.length / pageSize)),
  );
  return {
    folders: categories.map((c) => {
      const categorySubs = validSubs.filter((s) => s.category_id === c.id);
      const categoryFiles = c.is_active
        ? mapped.filter((f) =>
            categorySubs.some(
              (s) => s.is_active && f.subcategoryIds?.includes(s.id),
            ),
          )
        : [];
      const folderModifiedAt = new Date(
        Math.max(
          c.updated_at.getTime(),
          ...categorySubs
            .filter((s) => s.is_active)
            .map((s) => s.updated_at.getTime()),
        ),
      ).toISOString();
      return {
        id: c.id,
        name: c.name,
        active: c.is_active,
        ...libraryFolderMetadata(categoryFiles, folderModifiedAt),
        subcategories: categorySubs.map((s) => ({
          id: s.id,
          name: s.name,
          active: s.is_active,
          ...libraryFolderMetadata(
            s.is_active
              ? categoryFiles.filter((f) => f.subcategoryIds?.includes(s.id))
              : [],
            s.updated_at.toISOString(),
          ),
        })),
      };
    }),
    files: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    page,
  };
}
export async function libraryFile(id: number, studio = false, isAdmin = false) {
  const [post, links] = await Promise.all([
    db().pt_posts.findUnique({ where: { id } }),
    db().academy_library_subcategories.findMany({ where: { post_id: id } }),
  ]);
  if (!post || post.library_deleted_at) return null;
  const [allSubs, version] = await Promise.all([
    db().academy_subcategories.findMany({
      where: { id: { in: links.map((l) => l.subcategory_id) } },
    }),
    post.library_version_id
      ? db().academy_library_versions.findFirst({
          where: { id: post.library_version_id, post_id: id, status: "ready" },
        })
      : null,
  ]);
  const categories = await db().academy_categories.findMany({
    where: { id: { in: allSubs.map((s) => s.category_id) } },
  });
  const activeSubs = allSubs.filter(
    (s) =>
      s.is_active &&
      categories.some((c) => c.id === s.category_id && c.is_active),
  );
  const sub = activeSubs[0] ?? allSubs[0] ?? null;
  const category = categories.find((c) => c.id === sub?.category_id) ?? null;
  if (
    !studio &&
    ((post.library_privacy === "unlisted" ? !isAdmin : post.active !== 1) ||
      post.library_archived_at ||
      !decodeLegacyText(post.title).trim() ||
      !version ||
      !sub?.is_active ||
      !category?.is_active)
  )
    return null;
  return {
    post,
    version,
    sub,
    category,
    subcategoryIds: allSubs.map((s) => s.id),
    publicationIssues: libraryPublicationIssues({
      title: decodeLegacyText(post.title),
      classified: activeSubs.length > 0,
      versionId: version?.id ?? null,
    }),
  };
}
export async function libraryAccess(
  id: number,
  kind: string,
  studio: boolean,
  versionId?: string,
  download = false,
  viewer?: { userId: number; requestId: string; isAdmin?: boolean },
) {
  return (
    await resolveLibraryAccess(id, kind, studio, versionId, download, viewer)
  ).url;
}

export async function resolveLibraryAccess(
  id: number,
  kind: string,
  studio: boolean,
  requestedVersionId?: string,
  download = false,
  viewer?: { userId: number; requestId: string; isAdmin?: boolean },
) {
  const item = await libraryFile(id, studio, viewer?.isAdmin);
  if (!item) throw new Error("Arquivo não disponível.");
  const versionId = requestedVersionId ?? item.version?.id;
  if (kind === "cover-candidate") {
    if (!studio || !versionId) throw new Error("Sem permissão.");
    const cover = await db().academy_library_uploads.findFirst({
      where: { id: versionId, post_id: id, kind: "cover", status: "complete" },
    });
    if (
      !cover ||
      (await db().academy_library_cleanup.findUnique({
        where: { path: cover.path },
      }))
    )
      throw new Error("Miniatura indisponível.");
    return { url: await signedLibraryUrl(cover.bucket, cover.path), versionId };
  }
  if (kind === "cover") {
    if (!item.post.library_cover_path || !item.post.library_cover_bucket)
      throw new Error("Capa indisponível.");
    return {
      url: await signedLibraryUrl(
        item.post.library_cover_bucket,
        item.post.library_cover_path,
      ),
      versionId,
    };
  }
  const version =
    versionId && studio && versionId !== item.version?.id
      ? await db().academy_library_versions.findFirst({
          where: { id: versionId, post_id: id, status: "ready" },
        })
      : item.version;
  if (versionId && !studio && versionId !== item.version?.id)
    throw new Error("Versão não disponível.");
  if (!version) throw new Error("Versão não disponível.");
  const url = await signedLibraryUrl(
    version.bucket,
    version.path,
    download ? version.name : undefined,
  );
  if (download && !studio && viewer) {
    await recordLibraryDownload(
      id,
      version.id,
      viewer.userId,
      viewer.requestId,
    );
  }
  return { url, versionId: version.id };
}
async function queueDelete(
  tx: Tx,
  bucket: string,
  path: string,
  versionId?: string,
) {
  await tx.academy_library_cleanup.upsert({
    where: { path },
    create: { id: randomUUID(), bucket, path, version_id: versionId },
    update: {},
  });
}
export async function cleanupLibrary() {
  const { client } = libraryStorage();
  const expired = await db().academy_library_uploads.findMany({
    where: {
      status: "pending",
      created_at: { lt: new Date(Date.now() - 86400000) },
    },
    take: 30,
  });
  for (const upload of expired)
    await db().$transaction(async (tx) => {
      const post = await lockPost(tx, upload.post_id, true);
      const before = await fileSnapshot(tx, post.id);
      if (post.library_deleted_at) {
        await tx.academy_library_uploads.update({
          where: { id: upload.id },
          data: { status: "cancelled" },
        });
        await auditFileChange(tx, post.id, null, "upload-cancelled", before);
        return;
      }
      const current = await tx.academy_library_uploads.findUnique({
        where: { id: upload.id },
      });
      if (current?.status !== "pending") return;
      await tx.academy_library_uploads.update({
        where: { id: upload.id },
        data: { status: "expired" },
      });
      await queueDelete(tx, upload.bucket, upload.path);
      await auditFileChange(tx, post.id, null, "upload-expired", before);
    });
  for (const job of await db().academy_library_cleanup.findMany({
    where: { completed_at: null, not_before: { lte: new Date() } },
    take: 30,
    orderBy: { created_at: "asc" },
  })) {
    const [uploadOwner, versionOwner] = await Promise.all([
      db().academy_library_uploads.findFirst({
        where: { bucket: job.bucket, path: job.path },
        select: { post_id: true },
      }),
      db().academy_library_versions.findFirst({
        where: { bucket: job.bucket, path: job.path },
        select: { post_id: true },
      }),
    ]);
    const retained = await db().pt_posts.findFirst({
      where: {
        library_deleted_at: { not: null },
        OR: [
          {
            id: {
              in: [uploadOwner?.post_id, versionOwner?.post_id].filter(
                (id): id is number => id !== undefined,
              ),
            },
          },
          { library_cover_bucket: job.bucket, library_cover_path: job.path },
        ],
      },
      select: { id: true },
    });
    if (retained) {
      await db().academy_library_cleanup.deleteMany({
        where: { id: job.id, completed_at: null },
      });
      continue;
    }
    const { error } = await client.storage.from(job.bucket).remove([job.path]);
    await db().$transaction(async (tx) => {
      const ownerId = uploadOwner?.post_id ?? versionOwner?.post_id;
      if (ownerId) await lockPost(tx, ownerId, true);
      const currentJob = await tx.academy_library_cleanup.findUnique({
        where: { id: job.id },
      });
      if (!currentJob || currentJob.completed_at) return;
      await tx.academy_library_cleanup.update({
        where: { id: job.id },
        data: {
          attempts: { increment: 1 },
          completed_at: error ? null : new Date(),
        },
      });
      if (!error && job.version_id)
        await tx.academy_library_versions.update({
          where: { id: job.version_id },
          data: { status: "deleted", deleted_at: new Date() },
        });
      if (ownerId)
        await recordFileEvent(
          tx,
          ownerId,
          null,
          error ? "storage-cleanup-failed" : "storage-cleanup",
          {
            jobId: job.id,
            versionId: job.version_id,
            attempt: currentJob.attempts + 1,
          },
        );
    });
  }
}
async function auditedLibraryTransaction<T>(
  command: Exclude<LibraryCommand, { action: "create" }>,
  userId: number,
  run: (tx: Tx, post: Awaited<ReturnType<typeof lockPost>>) => Promise<T>,
): Promise<T> {
  return db().$transaction(async (tx) => {
    const post = await lockPost(tx, command.id, command.action === "delete");
    const before = await fileSnapshot(tx, command.id);
    const result = await run(tx, post);
    await auditFileChange(tx, command.id, userId, command.action, before);
    return result;
  }, transactionOptions);
}
export async function libraryCommand(
  command: LibraryCommand,
  userId: number,
): Promise<{ id?: number; uploadId?: string; signedUrl?: string }> {
  if (command.action === "delete") {
    await auditedLibraryTransaction(command, userId, async (tx, post) => {
      const existing = await tx.academy_library_events.findUnique({
        where: { id: command.requestId },
      });
      if (
        existing &&
        (existing.post_id !== post.id ||
          existing.user_id !== userId ||
          existing.action !== "delete")
      )
        throw new Error("Solicitação já utilizada.");
      if (post.library_deleted_at) return;
      // Cancel pending uploads without deleting their objects or completed history.
      await tx.academy_library_uploads.updateMany({
        where: { post_id: post.id, status: "pending" },
        data: { status: "cancelled" },
      });
      await tx.pt_posts.update({
        where: { id: post.id },
        data: {
          active: 0,
          library_deleted_at: new Date(),
          library_updated_at: new Date(),
        },
      });
      await tx.academy_library_events.create({
        data: {
          id: command.requestId,
          post_id: post.id,
          user_id: userId,
          action: "delete",
        },
      });
    });
    return { id: command.id };
  }
  if (command.action === "remove-cover") {
    await auditedLibraryTransaction(command, userId, async (tx, post) => {
      if (post.library_archived_at)
        throw new Error("Restaure o cadastro antes de alterar miniaturas.");
      const image = await tx.academy_library_uploads.findFirst({
        where: { id: command.uploadId, post_id: command.id, kind: "cover" },
      });
      if (!image) throw new Error("Miniatura não encontrada.");
      if (image.status === "removed") return;
      if (image.status !== "complete")
        throw new Error("Miniatura indisponível.");
      await tx.academy_library_uploads.update({
        where: { id: image.id },
        data: { status: "removed" },
      });
      await queueDelete(tx, image.bucket, image.path);
      if (post.library_cover_path === image.path) {
        const candidates = await tx.academy_library_uploads.findMany({
          where: { post_id: post.id, kind: "cover", status: "complete" },
          orderBy: [{ created_at: "asc" }, { id: "asc" }],
        });
        const queued = await tx.academy_library_cleanup.findMany({
          where: { path: { in: candidates.map((c) => c.path) } },
          select: { path: true },
        });
        const available = candidates.filter(
          (c) => !queued.some((q) => q.path === c.path),
        );
        const next =
          available.find(
            (c) =>
              c.created_at > image.created_at ||
              (c.created_at.getTime() === image.created_at.getTime() &&
                c.id > image.id),
          ) ?? available[0];
        await tx.pt_posts.update({
          where: { id: post.id },
          data: {
            library_cover_path: next?.path ?? null,
            library_cover_bucket: next?.bucket ?? null,
            library_updated_at: new Date(),
          },
        });
      }
    });
    await cleanupLibrary().catch(() => undefined);
    return { id: command.id };
  }
  if (command.action === "select-cover") {
    await auditedLibraryTransaction(command, userId, async (tx, post) => {
      if (post.library_archived_at)
        throw new Error("Restaure o cadastro antes de alterar a miniatura.");
      const cover = await tx.academy_library_uploads.findFirst({
        where: {
          id: command.uploadId,
          post_id: command.id,
          kind: "cover",
          status: "complete",
        },
      });
      if (
        !cover ||
        (await tx.academy_library_cleanup.findUnique({
          where: { path: cover.path },
        }))
      )
        throw new Error("Miniatura indisponível.");
      await tx.pt_posts.update({
        where: { id: command.id },
        data: {
          library_cover_path: cover.path,
          library_cover_bucket: cover.bucket,
          library_updated_at: new Date(),
        },
      });
    });
    return { id: command.id };
  }
  if (command.action === "create") {
    const row = await db().$transaction(async (tx) => {
      const created = await tx.pt_posts.create({
        data: {
          title: command.title.trim(),
          user_id: userId,
          active: 0,
          time: String(Math.floor(Date.now() / 1000)),
          library_created_at: new Date(),
          library_updated_at: new Date(),
        },
      });
      await auditFileChange(tx, created.id, userId, "create", null);
      return created;
    }, transactionOptions);
    return { id: row.id };
  }
  if (command.action === "upload") {
    validateUploadMetadata(command.kind, command.mime, command.bytes);
    const { client, bucket } = libraryStorage();
    const upload = await auditedLibraryTransaction(
      command,
      userId,
      async (tx, post) => {
        if (post.library_archived_at)
          throw new Error("Restaure o cadastro antes de enviar arquivos.");
        const existing = await tx.academy_library_uploads.findUnique({
          where: { id: command.requestId },
        });
        if (existing) {
          if (
            existing.post_id !== command.id ||
            existing.user_id !== userId ||
            existing.kind !== command.kind ||
            existing.bytes !== command.bytes ||
            existing.mime !== command.mime ||
            existing.name !== command.name ||
            existing.status !== "pending"
          )
            throw new Error("Solicitação de upload inválida ou já concluída.");
          return existing;
        }
        return tx.academy_library_uploads.create({
          data: {
            id: command.requestId,
            post_id: command.id,
            user_id: userId,
            kind: command.kind,
            bucket,
            path: `library/${command.id}/${command.kind}/${command.requestId}`,
            name: command.name,
            mime: command.mime,
            bytes: command.bytes,
          },
        });
      },
    );
    const { data, error } = await client.storage
      .from(bucket)
      .createSignedUploadUrl(upload.path, { upsert: false });
    if (error || !data) throw new Error("Não foi possível iniciar o envio.");
    return { uploadId: upload.id, signedUrl: data.signedUrl };
  }
  if (command.action === "complete") {
    if (!(await libraryFile(command.id, true)))
      throw new Error("Arquivo não encontrado.");
    const upload = await db().academy_library_uploads.findUnique({
      where: { id: command.uploadId },
    });
    if (!upload || upload.post_id !== command.id || upload.user_id !== userId)
      throw new Error("Upload não encontrado.");
    if (upload.status === "complete") return { id: command.id };
    if (upload.status !== "pending")
      throw new Error("Envio expirado. Selecione o arquivo novamente.");
    const checksum = await validateStoredFile(upload);
    await auditedLibraryTransaction(command, userId, async (tx, post) => {
      const current = await tx.academy_library_uploads.findUniqueOrThrow({
        where: { id: upload.id },
      });
      if (current.status === "complete") return;
      if (current.status !== "pending" || post.library_archived_at)
        throw new Error("Envio não pode ser concluído.");
      if (upload.kind === "cover") {
        await tx.pt_posts.update({
          where: { id: post.id },
          data: {
            library_cover_path: upload.path,
            library_cover_bucket: upload.bucket,
            library_updated_at: new Date(),
          },
        });
      } else {
        const version = await tx.academy_library_versions.create({
          data: {
            id: upload.id,
            post_id: post.id,
            number: post.library_next_version,
            bucket: upload.bucket,
            path: upload.path,
            name: upload.name,
            mime: upload.mime,
            bytes: upload.bytes,
            checksum,
            user_id: userId,
          },
        });
        const versions = await tx.academy_library_versions.findMany({
          where: { post_id: post.id, status: "ready" },
        });
        const keep = retainedVersionIds(
          versions,
          version.id,
          post.library_version_id,
        );
        for (const old of versions.filter((v) => !keep.has(v.id))) {
          await tx.academy_library_versions.update({
            where: { id: old.id },
            data: { status: "deleting" },
          });
          await queueDelete(tx, old.bucket, old.path, old.id);
        }
        await tx.pt_posts.update({
          where: { id: post.id },
          data: {
            library_version_id: version.id,
            library_next_version: { increment: 1 },
            library_document_at: new Date(),
            library_updated_at: new Date(),
          },
        });
      }
      await tx.academy_library_uploads.update({
        where: { id: upload.id },
        data: { status: "complete", completed_at: new Date() },
      });
    });
    await cleanupLibrary().catch(() => undefined);
    return { id: command.id };
  }
  await auditedLibraryTransaction(command, userId, async (tx, post) => {
    if (command.action === "save") {
      const ids = [
        ...new Set(
          command.subcategoryIds ??
            (command.subcategoryId ? [command.subcategoryId] : []),
        ),
      ];
      const subs = await tx.academy_subcategories.findMany({
        where: { id: { in: ids } },
      });
      if (subs.length !== ids.length)
        throw new Error("Uma subcategoria não está mais disponível.");
      if (post.active === 1 && ids.length === 0)
        throw new Error("Arquivo publicado precisa de uma subcategoria.");
      if (post.active === 1) {
        const categories = await tx.academy_categories.findMany({
          where: {
            id: { in: subs.map((s) => s.category_id) },
            is_active: true,
          },
        });
        if (
          !subs.some(
            (s) =>
              s.is_active && categories.some((c) => c.id === s.category_id),
          )
        )
          throw new Error(
            "Arquivo publicado precisa de uma subcategoria e categoria ativas.",
          );
      }
      await tx.pt_posts.update({
        where: { id: post.id },
        data: {
          title: command.title.trim(),
          description: command.description.trim(),
          tags: command.tags.trim(),
          library_updated_at: new Date(),
        },
      });
      await tx.academy_library_subcategories.deleteMany({
        where: { post_id: post.id },
      });
      if (ids.length)
        await tx.academy_library_subcategories.createMany({
          data: ids.map((subcategory_id) => ({
            post_id: post.id,
            subcategory_id,
          })),
        });
      return;
    }
    const eventAction =
      command.action === "visibility"
        ? `visibility:${command.privacy}`
        : command.action;
    const event = await tx.academy_library_events.findUnique({
      where: { id: command.requestId },
    });
    if (event) {
      if (
        event.post_id !== post.id ||
        event.user_id !== userId ||
        event.action !== eventAction ||
        ((command.action === "restore" ||
          command.action === "remove-version") &&
          event.version_id !== command.versionId)
      )
        throw new Error("Solicitação já utilizada.");
      return;
    }
    if (command.action === "remove-version") {
      if (post.library_archived_at)
        throw new Error("Restaure o cadastro primeiro.");
      if (post.library_version_id === command.versionId)
        throw new Error("Troque a versão em uso antes de excluir.");
      const version = await tx.academy_library_versions.findFirst({
        where: {
          id: command.versionId,
          post_id: post.id,
          status: { in: ["ready", "removed"] },
        },
      });
      if (!version) throw new Error("Versão indisponível.");
      await tx.academy_library_versions.update({
        where: { id: version.id },
        data: { status: "removed" },
      });
    } else if (command.action === "restore") {
      if (post.library_archived_at)
        throw new Error("Restaure o cadastro primeiro.");
      const version = await tx.academy_library_versions.findFirst({
        where: { id: command.versionId, post_id: post.id, status: "ready" },
      });
      if (!version) throw new Error("Versão indisponível.");
      if (version.id !== post.library_version_id)
        await tx.pt_posts.update({
          where: { id: post.id },
          data: {
            library_version_id: version.id,
            library_document_at: new Date(),
            library_updated_at: new Date(),
          },
        });
    } else if (
      command.action === "visibility" &&
      command.privacy === "unlisted"
    ) {
      if (post.library_archived_at)
        throw new Error("Restaure o cadastro primeiro.");
      await tx.pt_posts.update({
        where: { id: post.id },
        data: {
          active: 0,
          library_privacy: "unlisted",
          library_updated_at: new Date(),
        },
      });
    } else if (
      command.action === "publish" ||
      command.action === "visibility"
    ) {
      const links = await tx.academy_library_subcategories.findMany({
        where: { post_id: post.id },
      });
      const subs = await tx.academy_subcategories.findMany({
        where: {
          id: { in: links.map((l) => l.subcategory_id) },
          is_active: true,
        },
      });
      const categories = await tx.academy_categories.findMany({
        where: { id: { in: subs.map((s) => s.category_id) }, is_active: true },
      });
      const classified = subs.some((s) =>
        categories.some((c) => c.id === s.category_id),
      );
      const version = await tx.academy_library_versions.findFirst({
        where: {
          id: post.library_version_id ?? "",
          post_id: post.id,
          status: "ready",
        },
      });
      if (
        !post.title.trim() ||
        !classified ||
        !version ||
        post.library_archived_at
      )
        throw new Error(
          "Informe título, subcategoria e PDF antes de publicar.",
        );
      await tx.pt_posts.update({
        where: { id: post.id },
        data: {
          active: 1,
          library_privacy:
            command.action === "visibility" ? command.privacy : "public",
          library_published_at: post.library_published_at ?? new Date(),
          library_updated_at: new Date(),
        },
      });
    } else
      await tx.pt_posts.update({
        where: { id: post.id },
        data:
          command.action === "unpublish"
            ? {
                active: 0,
                library_privacy: "unlisted",
                library_updated_at: new Date(),
              }
            : command.action === "archive"
              ? { active: 0, library_archived_at: new Date() }
              : {
                  active: 0,
                  library_privacy: "unlisted",
                  library_archived_at: null,
                  library_updated_at: new Date(),
                },
      });
    await tx.academy_library_events.create({
      data: {
        id: command.requestId,
        post_id: post.id,
        user_id: userId,
        action: eventAction,
        version_id:
          command.action === "restore" || command.action === "remove-version"
            ? command.versionId
            : null,
      },
    });
  });
  return { id: command.id };
}
