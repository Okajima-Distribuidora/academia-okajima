import "server-only";

import { auditFileChange, fileSnapshot } from "@/lib/audit/content";
import { getPrisma } from "@/lib/db/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { StudioFileSubcategoryMove } from "./move-contract";

export async function moveStudioFileSubcategory(
  categoryId: number,
  move: StudioFileSubcategoryMove,
  actorId: number,
  prisma = getPrisma(),
): Promise<{ changed: boolean }> {
  const validId = (id: number) =>
    Number.isSafeInteger(id) && id > 0 && id <= 2147483647;
  if (
    !validId(categoryId) ||
    !move ||
    !validId(move.fileId) ||
    !validId(move.sourceId) ||
    !validId(move.destinationId) ||
    !validId(actorId) ||
    move.sourceId === move.destinationId
  )
    throw new Error("Movimentação inválida.");

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$queryRaw`SELECT id FROM pt_posts WHERE id = ${move.fileId} FOR UPDATE`;
    const file = await tx.pt_posts.findUnique({
      where: { id: move.fileId },
      select: { id: true, library_deleted_at: true },
    });
    if (!file || file.library_deleted_at)
      throw new Error("Arquivo não encontrado. Atualize a página.");

    const subcategories = await tx.$queryRaw<Array<{ id: number }>>`
      SELECT id FROM academy_subcategories
      WHERE category_id = ${categoryId}
        AND id IN (${move.sourceId}, ${move.destinationId})
      ORDER BY id FOR UPDATE
    `;
    if (subcategories.length !== 2)
      throw new Error("As subcategorias precisam pertencer à categoria atual.");

    const links = await tx.academy_library_subcategories.findMany({
      where: {
        post_id: move.fileId,
        subcategory_id: { in: [move.sourceId, move.destinationId] },
      },
      select: { subcategory_id: true },
    });
    const hasSource = links.some(
      (link) => link.subcategory_id === move.sourceId,
    );
    const hasDestination = links.some(
      (link) => link.subcategory_id === move.destinationId,
    );
    if (!hasSource) {
      if (hasDestination) return { changed: false };
      throw new Error(
        "O arquivo não está mais na subcategoria de origem. Atualize a página.",
      );
    }

    const before = await fileSnapshot(tx, move.fileId);
    if (!hasDestination)
      await tx.academy_library_subcategories.create({
        data: { post_id: move.fileId, subcategory_id: move.destinationId },
      });
    await tx.academy_library_subcategories.delete({
      where: {
        post_id_subcategory_id: {
          post_id: move.fileId,
          subcategory_id: move.sourceId,
        },
      },
    });
    await auditFileChange(tx, move.fileId, actorId, "categories:move", before);
    return { changed: true };
  });
}
