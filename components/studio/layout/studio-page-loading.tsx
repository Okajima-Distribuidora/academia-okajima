import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { StudioPageFrame } from "./studio-page-frame";

function LoadingFrame({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <StudioPageFrame>
      <div
        role="status"
        aria-label={label}
        className="flex min-w-0 flex-col gap-6"
      >
        <span className="sr-only">{label}</span>
        <div aria-hidden="true" className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <Skeleton className="h-9 w-64 max-w-full" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
            <Skeleton className="h-8 w-28" />
          </div>
          {children}
        </div>
      </div>
    </StudioPageFrame>
  );
}

function Metrics({ count = 3 }: { count?: 2 | 3 }) {
  return (
    <div
      className={
        count === 2 ? "grid grid-cols-2 gap-4" : "grid grid-cols-3 gap-4"
      }
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex min-w-0 flex-col gap-3 py-5">
          <Skeleton className="h-4 w-32 max-w-full" />
          <Skeleton className="h-8 w-20 max-w-full" />
        </div>
      ))}
    </div>
  );
}

function VideoRows({ count = 5 }: { count?: number }) {
  return (
    <div className="divide-y overflow-hidden rounded-lg border">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex min-w-0 items-center gap-4 p-4">
          <Skeleton className="aspect-video w-24 shrink-0 sm:w-28" />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <Skeleton className="h-4 w-3/4 max-w-72" />
            <Skeleton className="h-3 w-1/2 max-w-48" />
          </div>
          <Skeleton className="hidden h-4 w-24 shrink-0 md:block" />
        </div>
      ))}
    </div>
  );
}

function Chart() {
  return (
    <div className="flex flex-col gap-4">
      <Metrics />
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-56 w-full" />
    </div>
  );
}

export function StudioDashboardLoading() {
  return (
    <LoadingFrame label="Carregando dashboard">
      <div className="flex flex-wrap gap-4">
        {[1, 2, 3, 4, 5].map((tab) => (
          <Skeleton key={tab} className="h-8 w-24" />
        ))}
      </div>
      <Chart />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="aspect-video w-full" />
        </div>
        <VideoRows count={4} />
      </div>
    </LoadingFrame>
  );
}

export function StudioContentLoading() {
  return (
    <LoadingFrame label="Carregando conteúdo">
      <div className="flex gap-4">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-24" />
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[1, 2, 3, 4, 5].map((field) => (
          <div
            key={field}
            className={
              field === 1
                ? "flex min-w-0 flex-col gap-2 md:col-span-2"
                : "flex min-w-0 flex-col gap-2"
            }
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-full" />
          </div>
        ))}
        <div className="col-span-full flex justify-end gap-2">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-20" />
        </div>
      </div>
      <VideoRows />
      <Skeleton className="h-8 w-56 max-w-full self-end" />
    </LoadingFrame>
  );
}

export function StudioCategoriesLoading() {
  return (
    <LoadingFrame label="Carregando categorias">
      <Metrics count={2} />
      <div className="grid gap-4 lg:grid-cols-2">
        {[1, 2, 3, 4].map((category) => (
          <div
            key={category}
            className="flex min-w-0 flex-col gap-4 rounded-lg border p-5"
          >
            <Skeleton className="h-6 w-40 max-w-full" />
            <Metrics count={2} />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
    </LoadingFrame>
  );
}

export function StudioCategoryLoading() {
  return (
    <LoadingFrame label="Carregando dados da categoria">
      <Chart />
      <Skeleton className="h-6 w-48" />
      <VideoRows count={3} />
    </LoadingFrame>
  );
}

export function StudioFeaturedLoading() {
  return (
    <LoadingFrame label="Carregando destaque">
      <div className="grid min-w-0 gap-6 md:grid-cols-[23rem_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Skeleton className="h-5 w-32" />
          {[1, 2, 3].map((field) => (
            <div key={field} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-8 w-full" />
            </div>
          ))}
          <Skeleton className="h-8 w-24 self-end" />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="aspect-video w-full" />
        </div>
      </div>
      <Skeleton className="h-5 w-40" />
      <VideoRows count={4} />
    </LoadingFrame>
  );
}
