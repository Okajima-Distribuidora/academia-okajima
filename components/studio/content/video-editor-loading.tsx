import type { StudioVideoEditorSection } from "@/components/studio/layout/studio-sidebar-context";
import { Skeleton } from "@/components/ui/skeleton";

const titles = {
  details: "Detalhes do vídeo",
  analytics: "Análises",
  comments: "Comentários",
  categories: "Categorias",
};

export function VideoEditorLoading({
  section = "details",
}: {
  section?: StudioVideoEditorSection;
}) {
  return (
    <div
      role="status"
      aria-label={`Carregando ${titles[section]}`}
      className="flex min-w-0 flex-1 flex-col bg-background"
      data-editor-loading={section}
    >
      <span className="sr-only">Carregando {titles[section]}...</span>
      <div
        aria-hidden="true"
        className="flex min-h-24 justify-between gap-4 border-b px-5 pt-5 pb-4 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10"
      >
        <div className="flex min-w-0 flex-col gap-3">
          <Skeleton className="h-9 w-56 max-w-full" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        {section === "details" || section === "categories" ? (
          <Skeleton className="h-9 w-16 shrink-0" />
        ) : null}
      </div>
      <div aria-hidden="true" className="p-5 sm:p-8 lg:p-10">
        {section === "details" ? (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="flex min-w-0 flex-col gap-6">
              <div className="flex flex-col gap-3">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-9 w-full" />
              </div>
              <div className="flex flex-col gap-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-56 w-full" />
              </div>
              <div className="flex flex-col gap-3">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-5 w-24" />
              </div>
              <Skeleton className="h-5 w-28" />
              <Skeleton className="aspect-video w-full max-w-72" />
            </div>
            <div className="flex flex-col gap-5">
              <Skeleton className="aspect-video w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </div>
        ) : section === "analytics" ? (
          <div className="grid grid-cols-2 gap-8">
            {[1, 2].map((item) => (
              <div key={item} className="flex flex-col gap-3">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-8 w-20" />
              </div>
            ))}
            <Skeleton className="col-span-2 h-64 w-full" />
          </div>
        ) : section === "categories" ? (
          <div className="mx-auto flex max-w-4xl flex-col gap-6">
            {[1, 2].map((group) => (
              <div key={group} className="flex flex-col gap-4">
                <Skeleton className="h-5 w-36" />
                <div className="grid gap-2 sm:grid-cols-2">
                  {[1, 2, 3, 4].map((item) => (
                    <Skeleton key={item} className="h-11 w-full" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex max-w-4xl flex-col gap-6">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="flex gap-4 border-b pb-6">
                <Skeleton
                  className={
                    section === "comments"
                      ? "size-10 shrink-0 rounded-full"
                      : "size-5 shrink-0"
                  }
                />
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-2/3" />
                  {section === "comments" ? (
                    <Skeleton className="h-5 w-14" />
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
