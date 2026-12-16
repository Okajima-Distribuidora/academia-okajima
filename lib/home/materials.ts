import "server-only";

import { getPrisma } from "@/lib/db/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";
import { decodeLegacyText } from "@/lib/home/catalog";
import type { LibraryComplementaryMaterial } from "@/lib/library/contracts";

export interface HomeMaterialSection {
  categoryId: number;
  categoryName: string;
  subcategoryId: number;
  subcategoryName: string;
  materials: LibraryComplementaryMaterial[];
}

// The home is authenticated. Publication visibility applies here; anonymous
// opt-in is checked separately by the shared file page and asset endpoints.
export async function listHomeMaterialSections(
  client?: Pick<Prisma.TransactionClient, "$queryRaw">,
): Promise<HomeMaterialSection[]> {
  const rows = await (client ?? getPrisma()).$queryRaw<
    (Omit<LibraryComplementaryMaterial, "cover"> & {
      cover: number | bigint;
      categoryId: number;
      categoryName: string;
      subcategoryId: number;
      subcategoryName: string;
    })[]
  >`
    SELECT p.id, p.title, v.name AS fileName, v.mime, v.bytes,
      v.id AS versionId, (p.library_cover_path IS NOT NULL) AS cover,
      c.id AS categoryId, c.name AS categoryName,
      s.id AS subcategoryId, s.name AS subcategoryName
    FROM pt_posts p
    INNER JOIN academy_library_versions v
      ON v.id = p.library_version_id AND v.post_id = p.id
    INNER JOIN academy_library_subcategories l ON l.post_id = p.id
    INNER JOIN academy_subcategories s ON s.id = l.subcategory_id
    INNER JOIN academy_categories c ON c.id = s.category_id
    WHERE p.active = 1 AND p.library_privacy = 'public'
      AND p.library_archived_at IS NULL AND p.library_deleted_at IS NULL
      AND TRIM(p.title) <> '' AND v.status = 'ready' AND v.deleted_at IS NULL
      AND s.is_active = 1 AND c.is_active = 1
    ORDER BY c.sort_order, c.name, c.id, s.sort_order, s.name, s.id,
      p.library_document_at DESC, p.id DESC
  `;
  const sections = new Map<number, HomeMaterialSection>();
  for (const row of rows) {
    let section = sections.get(row.subcategoryId);
    if (!section) {
      section = {
        categoryId: row.categoryId,
        categoryName: decodeLegacyText(row.categoryName.trim()),
        subcategoryId: row.subcategoryId,
        subcategoryName: decodeLegacyText(row.subcategoryName.trim()),
        materials: [],
      };
      sections.set(row.subcategoryId, section);
    }
    section.materials.push({
      id: row.id,
      title: decodeLegacyText(row.title.trim()),
      fileName: row.fileName,
      mime: row.mime,
      bytes: Number(row.bytes),
      versionId: row.versionId,
      cover: Boolean(row.cover),
    });
  }
  return [...sections.values()];
}
