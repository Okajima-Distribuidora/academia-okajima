import "server-only";
import { PDFDocument } from "pdf-lib";
import { z } from "zod";
import { getPrisma } from "@/lib/db/prisma";
import {
  MAX_READING_SESSION_MS,
  mergePageTimes,
  type PageTimes,
  readingProgress,
} from "./engagement-rules";
import { LIBRARY_MAX_BYTES } from "./rules";
import { libraryFile } from "./server";
import { libraryStorage } from "./storage";

export const readingSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    sessionId: z.string().uuid(),
    versionId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("checkpoint"),
    sessionId: z.string().uuid(),
    sequence: z.number().int().min(1).max(100_000),
    pages: z
      .record(
        z.string().regex(/^[1-9]\d{0,4}$/),
        z.number().int().min(0).max(MAX_READING_SESSION_MS),
      )
      .refine((pages) => Object.keys(pages).length <= 10_000),
  }),
]);

export async function recordReading(
  postId: number,
  userId: number,
  input: z.infer<typeof readingSchema>,
  isAdmin = false,
) {
  const db = getPrisma();
  const item = await libraryFile(postId, false, isAdmin);
  if (!item?.version) throw new Error("Arquivo não disponível.");
  if (input.action === "start") {
    if (item.version.id !== input.versionId)
      throw new Error("Versão não disponível.");
    let pageCount = item.version.page_count;
    if (!pageCount) {
      const { data, error } = await libraryStorage()
        .client.storage.from(item.version.bucket)
        .download(item.version.path);
      if (error || !data || data.size > LIBRARY_MAX_BYTES)
        throw new Error("PDF indisponível.");
      const pdf = await PDFDocument.load(await data.arrayBuffer(), {
        updateMetadata: false,
      });
      pageCount = pdf.getPageCount();
      if (pageCount < 1 || pageCount > 10_000)
        throw new Error("PDF indisponível para acompanhamento.");
      await db.academy_library_versions.update({
        where: { id: item.version.id },
        data: { page_count: pageCount },
      });
    }
    // Serialize session starts per document, including repeated requests.
    return db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM pt_posts WHERE id = ${postId} FOR UPDATE`;
      const previous = await tx.academy_library_read_sessions.findUnique({
        where: { id: input.sessionId },
      });
      if (
        previous &&
        (previous.user_id !== userId ||
          previous.post_id !== postId ||
          previous.version_id !== input.versionId)
      )
        throw new Error("Sessão de leitura inválida.");
      if (!previous) {
        const recent = await tx.academy_library_read_sessions.count({
          where: {
            user_id: userId,
            post_id: postId,
            created_at: { gt: new Date(Date.now() - 60_000) },
          },
        });
        if (recent >= 10)
          throw new Error("Aguarde antes de abrir outra sessão.");
        await tx.academy_library_read_sessions.create({
          data: {
            id: input.sessionId,
            user_id: userId,
            post_id: postId,
            version_id: input.versionId,
            page_count: pageCount,
            page_ms: {},
          },
        });
      }
      return { pageCount };
    });
  }
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM academy_library_read_sessions WHERE id = ${input.sessionId} FOR UPDATE`;
    const session = await tx.academy_library_read_sessions.findUnique({
      where: { id: input.sessionId },
    });
    if (
      !session ||
      session.user_id !== userId ||
      session.post_id !== postId ||
      session.version_id !== item.version!.id
    )
      throw new Error("Sessão de leitura inválida.");
    if (input.sequence <= session.sequence) return { ok: true };
    const now = new Date();
    if (now.getTime() - session.created_at.getTime() > MAX_READING_SESSION_MS)
      throw new Error("Sessão de leitura expirada.");
    const budget = Math.min(
      30_000,
      Math.max(0, now.getTime() - session.updated_at.getTime()),
    );
    const pages = mergePageTimes(
      session.page_ms as PageTimes,
      input.pages,
      session.page_count,
      budget,
    );
    await tx.academy_library_read_sessions.update({
      where: { id: session.id },
      data: {
        page_ms: pages,
        sequence: input.sequence,
        active_ms: readingProgress(pages, session.page_count).activeMs,
        updated_at: now,
      },
    });
    return { ok: true };
  });
}

export async function libraryEngagement(postId: number) {
  const db = getPrisma();
  const [sessions, downloads, comments] = await Promise.all([
    db.academy_library_read_sessions.findMany({
      where: { post_id: postId },
      select: {
        user_id: true,
        version_id: true,
        page_count: true,
        page_ms: true,
      },
    }),
    db.academy_library_downloads.count({ where: { post_id: postId } }),
    db.academy_library_comments.count({
      where: { post_id: postId, hidden: false },
    }),
  ]);
  const progress = new Map<
    string,
    { user: number; count: number; pages: PageTimes }
  >();
  for (const session of sessions) {
    const key = `${session.user_id}:${session.version_id}`;
    const entry = progress.get(key) ?? {
      user: session.user_id,
      count: session.page_count,
      pages: {},
    };
    for (const [page, ms] of Object.entries(session.page_ms as PageTimes))
      entry.pages[page] = (entry.pages[page] ?? 0) + ms;
    progress.set(key, entry);
  }
  const readers = new Set<number>();
  const completed = new Set<number>();
  let consultedPages = 0;
  for (const entry of progress.values()) {
    const status = readingProgress(entry.pages, entry.count);
    if (status.started) readers.add(entry.user);
    if (status.completed) completed.add(entry.user);
    consultedPages += status.consulted;
  }
  return {
    downloads,
    views: sessions.length,
    viewers: new Set(sessions.map((s) => s.user_id)).size,
    readers: readers.size,
    completed: completed.size,
    consultedPages,
    comments,
  };
}
