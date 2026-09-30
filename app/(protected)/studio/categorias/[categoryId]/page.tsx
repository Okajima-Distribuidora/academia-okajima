import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";

import { CategoryOverview } from "@/components/studio/categories/category-overview";
import { requireStudioUser } from "@/lib/auth/session";
import { moveStudioVideoSubcategory } from "@/lib/studio/content/categories";
import {
  getStudioCategory,
  updateStudioCategory,
  updateStudioSubcategory,
} from "@/lib/studio/categories";
import { listStudioCategoryVideos } from "@/lib/studio/categories/videos";
import type {
  StudioVideoSubcategoryMove,
  StudioVideoSubcategoryMoveResult,
} from "@/lib/studio/categories/move-contract";
import { getStudioCategoryStats } from "@/lib/studio/stats";

export const metadata: Metadata = {
  title: "Dados da categoria | Academia Studio",
};

export default async function StudioCategoryPage({
  params,
}: {
  params: Promise<{ categoryId: string }>;
}) {
  await requireStudioUser();
  const { categoryId } = await params;
  if (!/^\d+$/.test(categoryId)) notFound();
  const id = Number(categoryId);
  const category = await getStudioCategory(id);
  if (!category) notFound();
  const [stats, subcategories] = await Promise.all([
    getStudioCategoryStats(id),
    listStudioCategoryVideos(category),
  ]);
  async function editCategoryAction(formData: FormData) {
    "use server";

    await requireStudioUser();
    const result = await updateStudioCategory(id, formData);
    if (result.status === "success") {
      revalidatePath(`/studio/categorias/${id}`);
      revalidatePath("/studio/categorias");
      revalidatePath("/", "layout");
    }
    return result;
  }
  async function editSubcategoryAction(formData: FormData) {
    "use server";

    await requireStudioUser();
    const result = await updateStudioSubcategory(id, formData);
    if (result.status === "success") {
      revalidatePath(`/studio/categorias/${id}`);
      revalidatePath("/studio/categorias");
      revalidatePath("/", "layout");
    }
    return result;
  }
  async function moveVideoAction(
    move: StudioVideoSubcategoryMove,
  ): Promise<StudioVideoSubcategoryMoveResult> {
    "use server";

    const user = await requireStudioUser();
    try {
      await moveStudioVideoSubcategory(id, move, Number(user.id));
      revalidatePath(`/studio/categorias/${id}`);
      revalidatePath("/studio/conteudo");
      revalidatePath("/", "layout");
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível mover o vídeo.",
      };
    }
  }
  return (
    <CategoryOverview
      category={category}
      stats={stats}
      editCategoryAction={editCategoryAction}
      subcategories={subcategories}
      editSubcategoryAction={editSubcategoryAction}
      moveVideoAction={moveVideoAction}
    />
  );
}
