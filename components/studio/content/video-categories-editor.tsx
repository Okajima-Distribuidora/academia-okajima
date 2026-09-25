"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StudioPageHeader } from "@/components/studio/layout/studio-page-header";
import { UploadCategoryStep } from "@/components/studio/uploads/video-upload-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useInvalidateStudioContent } from "@/hooks/queries/use-studio-content";
import type { StudioCategory } from "@/lib/studio/categories/types";

export function VideoCategoriesEditor({
  title,
  categories,
  selectedIds,
  saveAction,
}: {
  title: string;
  categories: StudioCategory[];
  selectedIds: number[];
  saveAction: (ids: number[]) => Promise<{ ok: boolean; message?: string }>;
}) {
  const allowed = new Set(
    categories
      .filter((item) => item.isActive)
      .flatMap((item) =>
        item.subcategories.filter((sub) => sub.isActive).map((sub) => sub.id),
      ),
  );
  const initial = selectedIds.filter((id) => allowed.has(id));
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const invalidate = useInvalidateStudioContent();
  const dirty =
    saved.length !== draft.length || saved.some((id) => !draft.includes(id));
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <header className="border-b px-5 py-5 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10">
        <StudioPageHeader
          title="Categorias"
          description={title}
          actions={
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!dirty || saving}
                onClick={() => setDraft([...saved])}
              >
                Descartar alterações
              </Button>
              <Button
                disabled={!dirty || saving}
                onClick={async () => {
                  if (saving) return;
                  setSaving(true);
                  try {
                    const result = await saveAction(draft);
                    if (!result.ok) throw new Error(result.message);
                    setSaved([...draft]);
                    await invalidate();
                    router.refresh();
                    toast.add({ title: "Categorias salvas.", type: "success" });
                  } catch (error) {
                    toast.add({
                      title:
                        error instanceof Error
                          ? error.message
                          : "Não foi possível salvar as categorias.",
                      type: "error",
                    });
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {saving && <Spinner />}
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          }
        />
      </header>
      <UploadCategoryStep
        layout="page"
        categories={categories}
        selectedIds={draft}
        onSelectionChange={setDraft}
        disabled={saving}
        hideHeading
      />
    </main>
  );
}
