import { StudioPageFrame } from "@/components/studio/layout/studio-page-frame";
import { Skeleton } from "@/components/ui/skeleton";

export function LibraryItemsSkeleton({
  mode = "grid",
}: {
  mode?: "grid" | "list";
}) {
  return (
    <div role="status" aria-label="Carregando arquivos" aria-busy="true">
      <span className="sr-only">Carregando arquivos…</span>
      <div
        aria-hidden="true"
        className={
          mode === "grid"
            ? "grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3"
            : "flex flex-col gap-4 p-4 sm:p-5"
        }
      >
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="flex min-w-0 flex-col gap-3 rounded-lg border p-4"
          >
            {mode === "grid" && <Skeleton className="aspect-[4/3] w-full" />}
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LibraryPageLoading() {
  return (
    <main
      id="conteudo"
      className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8"
    >
      <div aria-hidden="true" className="flex flex-col gap-4">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-52" />
        <Skeleton className="h-4 w-72 max-w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      <LibraryItemsSkeleton />
    </main>
  );
}

export function UsersDataSkeleton() {
  return (
    <div
      role="status"
      aria-label="Carregando usuários"
      aria-busy="true"
      className="flex min-w-0 flex-col gap-6"
    >
      <span className="sr-only">Carregando usuários…</span>
      <div aria-hidden="true" className="flex min-w-0 flex-col gap-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <Skeleton key={item} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-9 w-full self-end sm:w-96" />
        <div className="flex flex-col gap-4 rounded-xl border p-4">
          <Skeleton className="h-8 w-full" />
          {[1, 2, 3, 4, 5].map((item) => (
            <Skeleton key={item} className="h-14 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function DocumentPageLoading() {
  return (
    <main
      id="conteudo"
      role="status"
      aria-label="Carregando documento"
      aria-busy="true"
      className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-8"
    >
      <span className="sr-only">Carregando documento…</span>
      <div aria-hidden="true" className="flex min-w-0 flex-col gap-6">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="aspect-[3/4] w-full max-w-2xl self-center" />
      </div>
    </main>
  );
}

export function UsersPageLoading() {
  return (
    <StudioPageFrame>
      <div aria-hidden="true" className="flex flex-col gap-3">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <UsersDataSkeleton />
    </StudioPageFrame>
  );
}
