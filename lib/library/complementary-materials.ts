import "server-only";

import { getPrisma } from "@/lib/db/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import { decodeLegacyText } from "@/lib/home/catalog";
import type { LibraryComplementaryMaterial } from "./contracts";

export async function listComplementaryMaterials(
  {
    categoryIds = [],
    subcategoryIds = [],
    publicOnly = false,
  }: {
    categoryIds?: readonly number[];
    subcategoryIds?: readonly number[];
    publicOnly?: boolean;
  },
  client?: Pick<Prisma.TransactionClient, "$queryRaw">,
): Promise<LibraryComplementaryMaterial[]> {
  const ids = [...new Set(subcategoryIds)].filter(
    (id) => Number.isSafeInteger(id) && id > 0,
  );
  const categories = [...new Set(categoryIds)].filter(
    (id) => Number.isSafeInteger(id) && id > 0,
  );
  if (!ids.length && !categories.length) return [];
  const matchesSubcategory = ids.length
    ? Prisma.sql`s.id IN (${Prisma.join(ids)})`
    : Prisma.sql`FALSE`;
  const matchesCategory = categories.length
    ? Prisma.sql`c.id IN (${Prisma.join(categories)})`
    : Prisma.sql`FALSE`;
  // EXISTS keeps a material unique even when it matches several subcategories.
  // These are the same publication requirements used by the public Library.
  const rows = await (client ?? getPrisma()).$queryRaw<
    (Omit<LibraryComplementaryMaterial, "cover"> & { cover: number | bigint })[]
  >(Prisma.sql`
    SELECT p.id, p.title, v.name AS fileName, v.mime, v.bytes,
      v.id AS versionId, (p.library_cover_path IS NOT NULL) AS cover
    FROM pt_posts p
    INNER JOIN academy_library_versions v
      ON v.id = p.library_version_id AND v.post_id = p.id
    WHERE p.active = 1 AND p.library_privacy = 'public'
      AND (${publicOnly} = FALSE OR p.public_access = TRUE)
      AND p.library_archived_at IS NULL AND p.library_deleted_at IS NULL
      AND TRIM(p.title) <> '' AND v.status = 'ready' AND v.deleted_at IS NULL
      AND EXISTS (
        SELECT 1 FROM academy_library_subcategories l
        INNER JOIN academy_subcategories s ON s.id = l.subcategory_id
        INNER JOIN academy_categories c ON c.id = s.category_id
        WHERE l.post_id = p.id AND (${matchesSubcategory} OR ${matchesCategory})
          AND s.is_active = 1 AND c.is_active = 1
      )
    ORDER BY p.library_document_at DESC, p.id DESC
  `);
  return rows.map((row) => ({
    ...row,
    title: decodeLegacyText(row.title.trim()),
    bytes: Number(row.bytes),
    cover: Boolean(row.cover),
  }));
}
