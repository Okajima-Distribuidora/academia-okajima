import type { StudioContentType } from "./contracts";

export const uploadFilterOptions = [
  { value: "uploading", label: "Enviando / interrompido" },
  { value: "processing", label: "Processando" },
  { value: "ready", label: "Concluído" },
  { value: "cancelled", label: "Cancelado" },
] as const;

export interface StudioContentFilters {
  name: string;
  categoryIds: number[];
  subcategoryIds: number[];
  privacy: number[];
  statuses: Array<(typeof uploadFilterOptions)[number]["value"]>;
  from: string;
  to: string;
}

export const emptyContentFilters: StudioContentFilters = {
  name: "",
  categoryIds: [],
  subcategoryIds: [],
  privacy: [],
  statuses: [],
  from: "",
  to: "",
};

type SearchParams =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

export function parseContentFilters(
  params: SearchParams,
): StudioContentFilters {
  const values = (key: string): string[] => {
    if (params instanceof URLSearchParams) return params.getAll(key);
    const value = params[key];
    return Array.isArray(value) ? value : value ? [value] : [];
  };
  const ids = (key: string) =>
    [
      ...new Set(
        values(key)
          .filter((v) => /^\d+$/.test(v))
          .map(Number)
          .filter((id) => Number.isSafeInteger(id) && id > 0),
      ),
    ]
      .sort((a, b) => a - b)
      .slice(0, 100);
  const date = (key: string) => {
    const value = values(key)[0] ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
    const parsed = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
      ? value
      : "";
  };
  let from = date("de");
  let to = date("ate");
  if (from && to && from > to) [from, to] = [to, from];
  return {
    name: (values("nome")[0] ?? "").trim().slice(0, 100),
    categoryIds: ids("categoria"),
    subcategoryIds: ids("subcategoria"),
    privacy: [
      ...new Set(
        values("visibilidade")
          .filter((v) => ["0", "1", "2"].includes(v))
          .map(Number),
      ),
    ].sort(),
    statuses: uploadFilterOptions
      .filter((option) => values("status").includes(option.value))
      .map((option) => option.value),
    from,
    to,
  };
}

export function contentSearchParams(
  type: StudioContentType,
  page: number,
  filters: StudioContentFilters,
) {
  const params = new URLSearchParams();
  if (type === "shorts") params.set("tipo", type);
  if (page > 1) params.set("pagina", String(page));
  if (filters.name) params.set("nome", filters.name);
  for (const id of filters.categoryIds) params.append("categoria", String(id));
  for (const id of filters.subcategoryIds)
    params.append("subcategoria", String(id));
  for (const privacy of filters.privacy)
    params.append("visibilidade", String(privacy));
  for (const status of filters.statuses) params.append("status", status);
  if (filters.from) params.set("de", filters.from);
  if (filters.to) params.set("ate", filters.to);
  return params;
}

export function getContentPageHref(
  type: StudioContentType,
  page: number,
  filters = emptyContentFilters,
) {
  const query = contentSearchParams(type, page, filters).toString();
  return query ? `/studio/conteudo?${query}` : "/studio/conteudo";
}

export function escapeLikeText(value: string) {
  return value.replace(/[!%_]/g, "!$&");
}
