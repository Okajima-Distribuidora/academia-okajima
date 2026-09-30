import type { Metadata } from "next";
import { LibraryExplorer } from "@/components/library/explorer";
import { requireUser } from "@/lib/auth/session";
import { libraryCatalog } from "@/lib/library/server";
export const metadata: Metadata = { title: "Biblioteca" };
export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const params = await searchParams;
  const category = Number(params.category) || undefined;
  const subcategory = Number(params.subcategory) || undefined;
  const q = typeof params.q === "string" ? params.q.slice(0, 200) : "";
  const catalog = await libraryCatalog({
    category,
    subcategory,
    q: subcategory ? q : "",
    titleOnly: true,
    page: Math.max(1, Math.floor(Number(params.page) || 1)),
  });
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
