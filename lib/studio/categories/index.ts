import "server-only";
import type { Kysely } from "kysely";
import { getDb } from "@/lib/db";
import { getPrisma } from "@/lib/db/prisma";
import type { Database } from "@/lib/db/types";
import type {
  CategoryEditState,
  StudioCategory,
  StudioCategoryDetails,
} from "@/lib/studio/categories/types";
import { privatizeUncategorizedVideos } from "@/lib/studio/content/category-privacy-server";
import {
  lockFeaturedSelection,
  reconcileFeaturedSelection,
} from "@/lib/studio/featured/replacements";

export function slugifyCategoryName(value: string): string {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);

  return slug || "categoria";
}

function requiredText(formData: FormData, key: string): string {
  const value = formData.get(key);
  if (typeof value !== "string") return "";
  return value.trim();
}

function optionalText(formData: FormData, key: string): string | null {
  const value = requiredText(formData, key);
  return value ? value : null;
}

function optionalInteger(formData: FormData, key: string): number {
  const value = requiredText(formData, key);
  if (!value) return 0;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

async function uniqueCategorySlug(name: string): Promise<string> {
  const prisma = getPrisma();
  const base = slugifyCategoryName(name).slice(0, 130);
  let slug = base;
  let suffix = 2;

  while (await prisma.academy_categories.findUnique({ where: { slug } })) {
    slug = `${base}-${suffix}`.slice(0, 140);
    suffix += 1;
  }

  return slug;
}

async function uniqueSubcategorySlug(
  categoryId: number,
  name: string,
): Promise<string> {
  const prisma = getPrisma();
  const base = slugifyCategoryName(name).slice(0, 130);
  let slug = base;
  let suffix = 2;

  while (
    await prisma.academy_subcategories.findUnique({
      where: { category_id_slug: { category_id: categoryId, slug } },
    })
  ) {
    slug = `${base}-${suffix}`.slice(0, 140);
    suffix += 1;
  }

  return slug;
}

export async function listStudioCategories(): Promise<StudioCategory[]> {
  const prisma = getPrisma();
  const categories = await prisma.academy_categories.findMany({
    orderBy: [{ sort_order: "asc" }, { name: "asc" }],
    include: {
      subcategories: {
        orderBy: [{ sort_order: "asc" }, { name: "asc" }],
        include: { _count: { select: { videos: true } } },
      },
    },
  });

  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    sortOrder: category.sort_order,
    isActive: category.is_active,
    subcategories: category.subcategories.map((subcategory) => ({
      id: subcategory.id,
      categoryId: subcategory.category_id,
      name: subcategory.name,
      slug: subcategory.slug,
      description: subcategory.description,
      sortOrder: subcategory.sort_order,
      isActive: subcategory.is_active,
      videosCount: subcategory._count.videos,
    })),
  }));
}

export async function createStudioCategory(formData: FormData): Promise<void> {
  const name = requiredText(formData, "name");
  if (!name) return;

  await getPrisma().academy_categories.create({
    data: {
      name: name.slice(0, 120),
      slug: await uniqueCategorySlug(name),
      description: optionalText(formData, "description"),
      sort_order: optionalInteger(formData, "sortOrder"),
      is_active: true,
    },
  });
}

export async function getStudioCategory(
  id: number,
): Promise<StudioCategoryDetails | null> {
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) return null;
  const category = await getPrisma().academy_categories.findUnique({
    where: { id },
  });
  if (!category) return null;
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    sortOrder: category.sort_order,
    isActive: category.is_active,
  };
}

export async function updateStudioCategory(
  id: number,
  formData: FormData,
  db?: Kysely<Database>,
): Promise<CategoryEditState> {
  const name = requiredText(formData, "name");
  const description = optionalText(formData, "description");
  const status = requiredText(formData, "status");
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
    return { status: "error", message: "Categoria não encontrada." };
  }
  if (!name || name.length > 120) {
    return {
      status: "error",
      message: "Informe um nome com até 120 caracteres.",
    };
  }
  if (description && description.length > 500) {
    return {
      status: "error",
      message: "A descrição deve ter até 500 caracteres.",
    };
  }
  if (status !== "active" && status !== "inactive") {
    return {
      status: "error",
      message: "Selecione um status válido para a categoria.",
    };
  }
  // Keep the public slug and all existing video/subcategory relationships stable.
  const result = await (db ?? getDb()).transaction().execute(async (tx) => {
    await lockFeaturedSelection(tx);
    const result = await tx
      .updateTable("academy_categories")
      .set({
        name,
        description,
        is_active: status === "active" ? 1 : 0,
        updated_at: new Date(),
      })
      .where("id", "=", id)
      .executeTakeFirst();
    if (status === "inactive" && Number(result.numUpdatedRows) > 0) {
      await privatizeUncategorizedVideos(tx);
      await reconcileFeaturedSelection(tx);
    }
    return result;
  });
  return Number(result.numUpdatedRows) > 0
    ? { status: "success", message: "Categoria atualizada com sucesso." }
    : { status: "error", message: "Categoria não encontrada." };
}

export async function createStudioSubcategory(
  formData: FormData,
): Promise<void> {
  const categoryIdValue = requiredText(formData, "categoryId");
  const categoryId = Number(categoryIdValue);
  const name = requiredText(formData, "name");

  if (!name || !Number.isSafeInteger(categoryId) || categoryId < 1) return;

  await getPrisma().academy_subcategories.create({
    data: {
      category_id: categoryId,
      name: name.slice(0, 120),
      slug: await uniqueSubcategorySlug(categoryId, name),
      description: optionalText(formData, "description"),
      sort_order: optionalInteger(formData, "sortOrder"),
      is_active: true,
    },
  });
}

export async function updateStudioSubcategory(
  categoryId: number,
  formData: FormData,
  db?: Kysely<Database>,
): Promise<CategoryEditState> {
  const subcategoryId = Number(requiredText(formData, "subcategoryId"));
  const name = requiredText(formData, "name");
  const description = optionalText(formData, "description");
  const status = requiredText(formData, "status");
  if (
    !Number.isSafeInteger(categoryId) ||
    categoryId < 1 ||
    categoryId > 2147483647 ||
    !Number.isSafeInteger(subcategoryId) ||
    subcategoryId < 1 ||
    subcategoryId > 2147483647
  )
    return { status: "error", message: "Subcategoria não encontrada." };
  if (!name || name.length > 120)
    return {
      status: "error",
      message: "Informe um título com até 120 caracteres.",
    };
  if (description && description.length > 500)
    return {
      status: "error",
      message: "A descrição deve ter até 500 caracteres.",
    };
  if (status !== "active" && status !== "inactive")
    return {
      status: "error",
      message: "Selecione um status válido para a subcategoria.",
    };

  // Keep the public slug, category and existing video/library links stable.
  const result = await (db ?? getDb()).transaction().execute(async (tx) => {
    await lockFeaturedSelection(tx);
    const result = await tx
      .updateTable("academy_subcategories")
      .set({
        name,
        description,
        is_active: status === "active" ? 1 : 0,
        updated_at: new Date(),
      })
      .where("id", "=", subcategoryId)
      .where("category_id", "=", categoryId)
      .executeTakeFirst();
    if (status === "inactive" && Number(result.numUpdatedRows) > 0) {
      await privatizeUncategorizedVideos(tx);
      await reconcileFeaturedSelection(tx);
    }
    return result;
  });
  return Number(result.numUpdatedRows) > 0
    ? { status: "success", message: "Subcategoria atualizada com sucesso." }
    : { status: "error", message: "Subcategoria não encontrada." };
}
