import type { LibraryFile } from "./contracts";

export const libraryPageSize = 24;
export type LibraryView = "list" | "grid";
export function libraryStudioPageSize(view: LibraryView = "grid") {
  return view === "list" ? 20 : 21;
}
export const visibilityOptions = [
  { value: "public", label: "Público" },
  { value: "private", label: "Privado" },
  { value: "unlisted", label: "Não listado" },
  { value: "archived", label: "Arquivado" },
] as const;
export type LibraryVisibility = (typeof visibilityOptions)[number]["value"];
export interface LibraryStudioFilters {
  name: string;
  categoryIds: number[];
  visibility: LibraryVisibility[];
  from: string;
  to: string;
}
export const emptyLibraryFilters: LibraryStudioFilters = {
  name: "",
  categoryIds: [],
  visibility: [],
  from: "",
  to: "",
};
function dateParam(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : "";
}
export function parseLibraryFilters(
  params: URLSearchParams,
): LibraryStudioFilters {
  const from = dateParam(params.get("from"));
  const to = dateParam(params.get("to"));
  return {
    name: (params.get("name") ?? "").trim().slice(0, 100),
    categoryIds: [
      ...new Set(
        (params.get("categories") ?? "")
          .split(",")
          .map(Number)
          .filter((n) => Number.isSafeInteger(n) && n > 0),
      ),
    ].sort((a, b) => a - b),
    visibility: visibilityOptions
      .filter((o) =>
        (params.get("visibility") ?? "").split(",").includes(o.value),
      )
      .map((o) => o.value),
    from: from && to && from > to ? to : from,
    to: from && to && from > to ? from : to,
  };
}
export function libraryFilterParams(
  filters: LibraryStudioFilters,
  page = 1,
  view?: LibraryView,
) {
  const params = new URLSearchParams();
  if (view) params.set("view", view);
  if (filters.name) params.set("name", filters.name);
  if (filters.categoryIds.length)
    params.set("categories", filters.categoryIds.join(","));
  if (filters.visibility.length)
    params.set("visibility", filters.visibility.join(","));
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (page > 1) params.set("page", String(page));
  return params;
}
export function libraryPageNumber(value: string | null) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : 1;
}
export function libraryVisibility(
  file: Pick<LibraryFile, "archived" | "active" | "privacy">,
): LibraryVisibility {
  return file.archived
    ? "archived"
    : (file.privacy ?? (file.active ? "public" : "unlisted"));
}
// Calendar dates follow the academy's timezone, including the last day of a range.
export function libraryCalendarDate(value: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}
export function matchesLibraryFilters(
  file: LibraryFile,
  filters: LibraryStudioFilters,
) {
  const date = file.updatedAt ? libraryCalendarDate(file.updatedAt) : "";
  return (
    file.title
      .toLocaleLowerCase("pt-BR")
      .includes(filters.name.toLocaleLowerCase("pt-BR")) &&
    (!filters.categoryIds.length ||
      (
        file.categoryIds ?? (file.categoryId === null ? [] : [file.categoryId])
      ).some((id) => filters.categoryIds.includes(id))) &&
    (!filters.visibility.length ||
      filters.visibility.includes(libraryVisibility(file))) &&
    (!filters.from || (!!date && date >= filters.from)) &&
    (!filters.to || (!!date && date <= filters.to))
  );
}
export function libraryDateGroup(value: string | null, now = new Date()) {
  if (!value) return "Mais antigos";
  const day = new Date(`${libraryCalendarDate(value)}T00:00:00Z`);
  const today = new Date(`${libraryCalendarDate(now.toISOString())}T00:00:00Z`);
  const days = Math.floor((today.getTime() - day.getTime()) / 86400000);
  if (days <= 0) return "Hoje";
  if (days === 1) return "Ontem";
  const weekday = (today.getUTCDay() + 6) % 7;
  if (days <= weekday) return "Anteriormente nessa semana";
  if (
    day.getUTCFullYear() === today.getUTCFullYear() &&
    day.getUTCMonth() === today.getUTCMonth()
  )
    return "Anteriormente nesse mês";
  return "Mais antigos";
}
