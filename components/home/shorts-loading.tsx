import { Skeleton } from "@/components/ui/skeleton";

export function ShortCaptionSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <Skeleton className="h-3 w-32" />
      <Skeleton className="h-5 w-4/5" />
      <Skeleton className="h-5 w-3/5" />
      <Skeleton className="mt-2 h-1 w-full" />
    </div>
  );
}

export function ShortActionsSkeleton() {
  return (
    <div
      className="shorts-reactions"
      role="status"
      aria-label="Carregando ações"
    >
      {[0, 1].map((item) => (
        <div key={item} className="shorts-action" aria-hidden="true">
          <Skeleton className="size-12 rounded-full md:size-14" />
          <Skeleton className="h-3 w-10" />
        </div>
      ))}
    </div>
  );
}

export function ShortsPageSkeleton() {
  return (
    <main
      id="conteudo"
      className="shorts-stage"
      aria-busy="true"
      aria-label="Carregando Shorts"
    >
      <span className="sr-only" role="status">
        Carregando Shorts
      </span>
      <header className="shorts-heading">
        <span className="shorts-heading-icon" aria-hidden="true" />
        <h1>Shorts</h1>
      </header>
      <div className="shorts-layout" aria-hidden="true">
        <div className="shorts-player">
          <Skeleton className="size-full rounded-none" />
          <div className="shorts-controls">
            <Skeleton className="size-11 rounded-full" />
            <Skeleton className="size-11 rounded-full" />
          </div>
          <div className="shorts-caption">
            <ShortCaptionSkeleton />
          </div>
        </div>
        <div className="shorts-actions">
          <ShortActionsSkeleton />
          <div className="shorts-action">
            <Skeleton className="size-12 rounded-full md:size-14" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
      </div>
      <div className="shorts-navigation" aria-hidden="true">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="size-11 rounded-full" />
      </div>
    </main>
  );
}
