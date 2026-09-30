"use client";
import { useState } from "react";
import { StudioPageHeader } from "@/components/studio/layout/studio-page-header";
import { UploadCategoryStep } from "@/components/studio/uploads/video-upload-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
  type LibraryEditorData,
  useLibraryCommand,
} from "@/hooks/queries/use-library";
import type { LibraryFolder } from "@/lib/library/contracts";

export function LibraryCategoriesEditor({
  file,
  folders,
}: {
  file: LibraryEditorData["file"];
  folders: LibraryFolder[];
}) {
  const [draft, setDraft] = useState<number[]>(file.subcategoryIds);
  const command = useLibraryCommand();
  const dirty =
    [...draft].sort().join(",") !== [...file.subcategoryIds].sort().join(",");
  const disabled = command.isPending || file.archived;
  const categories = folders.map((folder) => ({
    id: folder.id,
    name: folder.name,
    slug: "",
    description: null,
    sortOrder: 0,
    isActive: folder.active !== false,
    subcategories: folder.subcategories.map((sub) => ({
      id: sub.id,
      categoryId: folder.id,
      name: sub.name,
      slug: "",
      description: null,
      sortOrder: 0,
      isActive: sub.active !== false,
      videosCount: 0,
    })),
  }));
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <header className="border-b px-5 py-5 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10">
        <StudioPageHeader
          title="Categorias"
          description={file.title}
          actions={
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!dirty || disabled}
                onClick={() => setDraft(file.subcategoryIds)}
              >
                Descartar alterações
              </Button>
              <Button
                disabled={!dirty || disabled}
                onClick={async () => {
                  if (disabled) return;
                  try {
                    await command.mutateAsync({
                      action: "save",
                      id: file.id,
                      title: file.title,
                      description: file.description,
                      tags: file.tags,
                      subcategoryIds: draft,
                    });
                    toast.add({ title: "Categoria salva.", type: "success" });
                  } catch {
                    /* Error below. */
                  }
                }}
              >
                {command.isPending && <Spinner />}
                {command.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          }
        />
      </header>
      <p className="px-5 pt-5 text-sm text-muted-foreground sm:px-8 lg:px-10">
        Selecione as subcategorias em que o arquivo será exibido.
      </p>
      {command.error && (
        <p
          role="alert"
          className="px-5 pt-3 text-sm text-destructive sm:px-8 lg:px-10"
        >
          {command.error.message}
        </p>
      )}
      <UploadCategoryStep
        layout="page"
        showInactive
        categories={categories}
        selectedIds={draft}
        onSelectionChange={setDraft}
        disabled={disabled}
        hideHeading
      />
    </main>
  );
}
