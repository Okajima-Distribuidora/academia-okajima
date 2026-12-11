import "server-only";

import { getPrisma } from "@/lib/db/prisma";
import { decodeLegacyText } from "@/lib/home/catalog";

export type StudioCategoryFile = {
  id: number;
  title: string;
  description: string;
  cover: boolean;
  status: string;
};

export async function listStudioCategoryFiles(categoryId: number) {
  const subcategories = await getPrisma().academy_subcategories.findMany({
    where: { category_id: categoryId },
    select: { id: true },
  });
  const ids = subcategories.map((subcategory) => subcategory.id);
  if (!ids.length) return [];

  const links = await getPrisma().academy_library_subcategories.findMany({
    where: { subcategory_id: { in: ids } },
    select: { post_id: true, subcategory_id: true },
  });
  const postIds = [...new Set(links.map((link) => link.post_id))];
  if (!postIds.length)
    return ids.map((id) => ({ id, files: [] as StudioCategoryFile[] }));

  const posts = await getPrisma().pt_posts.findMany({
    where: { id: { in: postIds }, library_deleted_at: null },
    select: {
      id: true,
      title: true,
      description: true,
      active: true,
      library_privacy: true,
      library_archived_at: true,
      library_cover_path: true,
      library_document_at: true,
    },
    orderBy: [{ library_document_at: "desc" }, { id: "desc" }],
  });
  const presented = posts.map((post) => ({
    id: post.id,
    title: decodeLegacyText(post.title),
    description: decodeLegacyText(post.description),
    cover: Boolean(post.library_cover_path),
    status: post.library_archived_at
      ? "Arquivado"
      : post.active !== 1
        ? "Rascunho"
        : post.library_privacy === "private"
          ? "Privado"
          : post.library_privacy === "unlisted"
            ? "Não listado"
            : "Público",
  }));
  const linkedIds = new Map(
    ids.map((id) => [
      id,
      new Set(
        links
          .filter((link) => link.subcategory_id === id)
          .map((link) => link.post_id),
      ),
    ]),
  );
  return ids.map((id) => ({
    id,
    files: presented.filter((file) => linkedIds.get(id)?.has(file.id)),
  }));
}
