import { LibraryStudioManager } from "@/components/library/studio-manager";
import { requireStudioUser } from "@/lib/auth/session";
import { libraryCatalog } from "@/lib/library/server";
import {
  libraryPageNumber,
  parseLibraryFilters,
} from "@/lib/library/studio-filters";
export default async function StudioLibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStudioUser();
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams))
    if (typeof value === "string") params.set(key, value);
  const filters = parseLibraryFilters(params);
  const page = libraryPageNumber(params.get("page"));
  const view =
    params.get("view") === "list"
      ? "list"
      : params.get("view") === "grid"
        ? "grid"
        : undefined;
  return (
    <LibraryStudioManager
      key={params.toString()}
      initialFilters={filters}
      initialView={view}
      initial={
        await libraryCatalog({ studioFilters: filters, page, view }, true)
      }
    />
  );
}
