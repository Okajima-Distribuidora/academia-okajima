import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LibraryPageLoading } from "@/components/loading/page-skeletons";
import { LibraryExplorer } from "@/components/library/explorer";
import { requireUser } from "@/lib/auth/session";
import { libraryCatalog } from "@/lib/library/server";
export const metadata: Metadata = { title: "Biblioteca" };
export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <Suspense key={JSON.stringify(params)} fallback={<LibraryPageLoading />}>
      <LibraryPageContent searchParams={Promise.resolve(params)} />
    </Suspense>
  );
}

async function LibraryPageContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const params = await searchParams;
  const parseFolderId = (value: string | string[] | undefined) => {
    if (value === undefined) return undefined;
    const id = typeof value === "string" ? Number(value) : NaN;
    if (!Number.isSafeInteger(id) || id <= 0) notFound();
    return id;
  };
  const category = parseFolderId(params.category);
  const subcategory = parseFolderId(params.subcategory);
  const q = typeof params.q === "string" ? params.q.slice(0, 200) : "";
  const catalog = await libraryCatalog({
    category,
    subcategory,
    q: subcategory ? q : "",
    titleOnly: true,
    page: Math.max(1, Math.floor(Number(params.page) || 1)),
  });
  const selectedCategory = catalog.folders.find((folder) =>
    category
      ? folder.id === category
      : folder.subcategories.some((sub) => sub.id === subcategory),
  );
  if (
    (category && !selectedCategory) ||
    (subcategory &&
      !selectedCategory?.subcategories.some((sub) => sub.id === subcategory))
  ) {
    notFound();
  }
  return (
    <LibraryExplorer
      key={`${category ?? "root"}:${subcategory ?? "root"}:${q}`}
      catalog={catalog}
      categoryId={category}
      subcategoryId={subcategory}
      query={q}
    />
  );
}
