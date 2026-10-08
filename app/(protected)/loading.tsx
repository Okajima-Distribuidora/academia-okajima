"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ProtectedContentLoading } from "@/components/home/protected-shell-loading";
import { ShortsPageSkeleton } from "@/components/home/shorts-loading";

function RouteLoadingContent() {
  const pathname = usePathname();
  const params = useSearchParams();
  return pathname === "/" &&
    params.get("secao") === "shorts" &&
    !params.get("q")?.trim() ? (
    <ShortsPageSkeleton />
  ) : (
    <ProtectedContentLoading />
  );
}

export default function LoadingProtectedRoute() {
  return (
    <Suspense fallback={<ProtectedContentLoading />}>
      <RouteLoadingContent />
    </Suspense>
  );
}
