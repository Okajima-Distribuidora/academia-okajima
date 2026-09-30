import assert from "node:assert/strict";
import { test } from "node:test";
import type { LibraryFile } from "../../lib/library/contracts";
import {
  emptyLibraryFilters,
  libraryCalendarDate,
  libraryDateGroup,
  libraryFilterParams,
  libraryPageNumber,
  libraryVisibility,
  matchesLibraryFilters,
  parseLibraryFilters,
} from "../../lib/library/studio-filters";

const file: LibraryFile = {
  id: 5,
  title: "Revista Darumá",
  description: "Treinamento",
  tags: "vendas",
  active: true,
  archived: false,
  updatedAt: "2026-09-24T02:59:59.000Z",
  publishedAt: null,
  categoryId: 2,
  subcategoryId: 3,
  categoryName: "Academia",
  subcategoryName: "Revistas",
  cover: true,
  versionId: "v1",
  version: 1,
  bytes: 1024,
};
test("filtros combinam nome, categoria, visibilidade e período inclusivo no fuso da academia", () => {
  const filters = {
    ...emptyLibraryFilters,
    name: "DARUMÁ",
    categoryIds: [2],
    visibility: ["public" as const],
    from: "2026-09-23",
    to: "2026-09-23",
  };
  assert.equal(matchesLibraryFilters(file, filters), true);
  assert.equal(
    matchesLibraryFilters(file, { ...filters, name: "Treinamento" }),
    false,
  );
  assert.equal(
    matchesLibraryFilters(file, { ...filters, categoryIds: [7] }),
    false,
  );
  assert.equal(
    matchesLibraryFilters({ ...file, archived: true }, filters),
    false,
  );
  assert.equal(
    matchesLibraryFilters(
      { ...file, updatedAt: "2026-09-24T03:00:00Z" },
      filters,
    ),
    false,
  );
  assert.equal(
    matchesLibraryFilters({ ...file, updatedAt: null }, filters),
    false,
  );
  assert.equal(libraryVisibility({ ...file, active: false }), "unlisted");
  assert.equal(libraryVisibility({ ...file, archived: true }), "archived");
  assert.equal(libraryCalendarDate(file.updatedAt!), "2026-09-23");
});
test("parâmetros inválidos são normalizados e filtros sobrevivem à paginação", () => {
  const filters = parseLibraryFilters(
    new URLSearchParams(
      "name= Revista &categories=2,2,1,-5,Infinity&visibility=archived,nope,public&from=2026-09-25&to=2026-09-23",
    ),
  );
  assert.deepEqual(filters.categoryIds, [1, 2]);
  assert.equal(filters.from, "2026-09-23");
  assert.equal(filters.to, "2026-09-25");
  assert.deepEqual(
    parseLibraryFilters(libraryFilterParams(filters, 3)),
    filters,
  );
  assert.equal(
    parseLibraryFilters(new URLSearchParams("from=2026-02-30")).from,
    "",
  );
  for (const invalid of ["Infinity", "-1", "0", "1.2", null])
    assert.equal(libraryPageNumber(invalid), 1);
});
test("grupos de data respeitam hoje, ontem e início da semana", () => {
  const now = new Date("2026-09-23T12:00:00Z");
  assert.equal(libraryDateGroup("2026-09-24T01:00:00Z", now), "Hoje");
  assert.equal(libraryDateGroup("2026-09-22T12:00:00Z", now), "Ontem");
  assert.equal(
    libraryDateGroup("2026-09-21T12:00:00Z", now),
    "Anteriormente nessa semana",
  );
  assert.equal(
    libraryDateGroup("2026-09-20T12:00:00Z", now),
    "Anteriormente nesse mês",
  );
  assert.equal(
    libraryDateGroup("2026-09-01T12:00:00Z", now),
    "Anteriormente nesse mês",
  );
  assert.equal(libraryDateGroup("2026-08-31T12:00:00Z", now), "Mais antigos");
  assert.equal(libraryDateGroup(null, now), "Mais antigos");
  const monthBoundary = new Date("2026-10-01T12:00:00Z");
  assert.equal(
    libraryDateGroup("2026-09-30T12:00:00Z", monthBoundary),
    "Ontem",
  );
  assert.equal(
    libraryDateGroup("2026-09-29T12:00:00Z", monthBoundary),
    "Anteriormente nessa semana",
  );
  assert.equal(
    libraryDateGroup("2026-09-27T12:00:00Z", monthBoundary),
    "Mais antigos",
  );
  assert.equal(
    libraryDateGroup("2026-09-25T12:00:00Z", new Date("2026-09-28T12:00:00Z")),
    "Anteriormente nesse mês",
  );
});
