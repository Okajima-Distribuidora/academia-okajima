import "server-only";
import { getPrisma } from "@/lib/db/prisma";
import { decodeLegacyText } from "@/lib/home/catalog";
import type { LibraryFolder } from "./contracts";

// Navigation needs only classifications and document IDs, not the full catalog.
export async function listLibraryNavigation(): Promise<LibraryFolder[]> {
  const categories = await getPrisma().academy_categories.findMany({
    where: { is_active: true },
    select: { id: true, name: true },
    orderBy: [{ sort_order: "asc" }, { name: "asc" }, { id: "asc" }],
  });
  const rows = await getPrisma().$queryRaw<
    Array<{
      category_id: number;
      category_name: string;
      subcategory_id: number;
      subcategory_name: string;
      post_id: number;
    }>
  >`
    SELECT c.id AS category_id, c.name AS category_name,
           s.id AS subcategory_id, s.name AS subcategory_name, p.id AS post_id
    FROM academy_categories c
    INNER JOIN academy_subcategories s ON s.category_id = c.id AND s.is_active = 1
    INNER JOIN academy_library_subcategories l ON l.subcategory_id = s.id
    INNER JOIN pt_posts p ON p.id = l.post_id
    INNER JOIN academy_library_versions v ON v.id = p.library_version_id AND v.post_id = p.id AND v.status = 'ready'
    WHERE c.is_active = 1 AND p.active = 1 AND p.library_privacy = 'public'
      AND CHAR_LENGTH(TRIM(p.title)) > 0
      AND p.library_archived_at IS NULL AND p.library_deleted_at IS NULL
    ORDER BY c.sort_order, c.name, c.id, s.sort_order, s.name, s.id, p.id
  `;
  const folders = new Map<
    number,
    {
      folder: LibraryFolder;
      documents: Set<number>;
      subcategories: Map<
        number,
        { id: number; name: string; documents: Set<number> }
      >;
    }
  >();
  for (const row of rows) {
    let entry = folders.get(row.category_id);
    if (!entry) {
      entry = {
        folder: {
          id: row.category_id,
          name: decodeLegacyText(row.category_name),
          active: true,
          count: 0,
          subcategories: [],
        },
        documents: new Set(),
        subcategories: new Map(),
      };
      folders.set(row.category_id, entry);
    }
    entry.documents.add(row.post_id);
    let sub = entry.subcategories.get(row.subcategory_id);
    if (!sub) {
      sub = {
        id: row.subcategory_id,
        name: decodeLegacyText(row.subcategory_name),
        documents: new Set(),
      };
      entry.subcategories.set(row.subcategory_id, sub);
    }
    sub.documents.add(row.post_id);
  }
  return categories.map((category) => {
    const entry = folders.get(category.id);
    return {
      id: category.id,
      name: decodeLegacyText(category.name),
      active: true,
      count: entry?.documents.size ?? 0,
      subcategories: entry
        ? [...entry.subcategories.values()].map((sub) => ({
            id: sub.id,
            name: sub.name,
            active: true,
            count: sub.documents.size,
          }))
        : [],
    };
  });
}
