import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";

import { CategoryOverview } from "@/components/studio/categories/category-overview";
import { requireStudioUser } from "@/lib/auth/session";
import {
  getStudioCategory,
  updateStudioCategory,
  updateStudioSubcategory,
} from "@/lib/studio/categories";
import { listStudioCategoryFiles } from "@/lib/studio/categories/files";
import type {
  StudioFileSubcategoryMove,
  StudioVideoSubcategoryMoveResult,
} from "@/lib/studio/categories/move-contract";
import { moveStudioFileSubcategory } from "@/lib/studio/categories/move-file";
import {
  saveStudioCategoryVideoLayout,
  VideoOrderError,
} from "@/lib/studio/categories/order";
import type {
  StudioVideoLayout,
  StudioVideoOrderResult,
} from "@/lib/studio/categories/order-contract";
import { listStudioCategoryVideos } from "@/lib/studio/categories/videos";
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
  const [stats, subcategories, files] = await Promise.all([
    getStudioCategoryStats(id),
    listStudioCategoryVideos(category),
    listStudioCategoryFiles(id),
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
  async function moveFileAction(
    move: StudioFileSubcategoryMove,
  ): Promise<StudioVideoSubcategoryMoveResult> {
    "use server";

    const user = await requireStudioUser();
    try {
      await moveStudioFileSubcategory(id, move, Number(user.id));
      revalidatePath(`/studio/categorias/${id}`);
      revalidatePath("/studio/biblioteca");
      revalidatePath("/biblioteca");
      revalidatePath("/", "layout");
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível mover o arquivo.",
      };
    }
  }
  async function saveVideosAction(
    input: StudioVideoLayout,
  ): Promise<StudioVideoOrderResult> {
    "use server";
    const user = await requireStudioUser();
    try {
      await saveStudioCategoryVideoLayout(id, input, Number(user.id));
      revalidatePath(`/studio/categorias/${id}`);
      revalidatePath("/", "layout");
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof VideoOrderError
            ? error.message
            : "Não foi possível salvar as alterações. Tente novamente.",
      };
    }
  }
  return (
    <CategoryOverview
      category={category}
      stats={stats}
      editCategoryAction={editCategoryAction}
      subcategories={subcategories}
      files={files}
      editSubcategoryAction={editSubcategoryAction}
      moveFileAction={moveFileAction}
      saveVideosAction={saveVideosAction}
    />
  );
}
