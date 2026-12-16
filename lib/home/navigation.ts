import type { HomeCategoryNavigation } from "./catalog";

export function ethicsLibraryHref(
  categories: readonly HomeCategoryNavigation[],
) {
  const category = categories.find((item) => item.slug === "integracao");
  const subcategory = category?.subcategories.find(
    (item) => item.slug === "integracao-geral",
  );
  return category && subcategory
    ? `/biblioteca?category=${category.id}&subcategory=${subcategory.id}`
    : "/biblioteca";
}

export const homeSections = [
  {
    id: "home",
    label: "Home",
    description: "A visão geral da Academia Okajima.",
  },
  {
    id: "categoria",
    label: "Categoria",
    description: "Navegue pelos conteúdos organizados por categoria.",
  },
  {
    id: "shorts",
    label: "Shorts",
    description: "Conteúdos rápidos para aprender no seu ritmo.",
  },
  {
    id: "biblioteca",
    label: "Biblioteca",
    description: "Materiais e documentos da academia estarão disponíveis aqui.",
  },
] as const;

export type HomeSectionId = (typeof homeSections)[number]["id"];

export function getHomeSection(value: string | null | undefined) {
  return (
    homeSections.find((section) => section.id === value) ?? homeSections[0]
  );
}

export function normalizeHomeSearch(value: string | null | undefined) {
  return (value ?? "").trim().slice(0, 120);
}

export function homeSectionHref(id: HomeSectionId) {
  if (id === "biblioteca") return "/biblioteca";
  if (id === "categoria") return "/?secao=categoria";
  return id === "home" ? "/" : `/?secao=${id}`;
}

export function categoryHref(category: { slug: string }) {
  return `/categoria-${encodeURIComponent(category.slug)}`;
}

export function categorySubcategoryHref(
  category: { slug: string },
  subcategory: { id: string },
  shouldScrollToSubcategory = true,
) {
  if (!shouldScrollToSubcategory) return categoryHref(category);

  return `${categoryHref(category)}?subcategoria=${encodeURIComponent(subcategory.id)}`;
}

export function videoWatchHref(
  category: { slug: string },
  video: { vimeoId: string | null },
) {
  return video.vimeoId
    ? `${categoryHref(category)}/watch?v=${encodeURIComponent(video.vimeoId)}`
    : categoryHref(category);
}
