import assert from "node:assert/strict";
import test from "node:test";
import {
  DummyDriver,
  Kysely,
  MysqlAdapter,
  MysqlIntrospector,
  MysqlQueryCompiler,
} from "kysely";
import type { Database } from "../../lib/db/types";
import { queryKeys } from "../../lib/query/keys";
import { filterStudioContent } from "../../lib/studio/content/filter-query";
import {
  contentSearchParams,
  emptyContentFilters,
  escapeLikeText,
  getContentPageHref,
  parseContentFilters,
} from "../../lib/studio/content/filters";

test("normalizes repeated filters and rejects invalid values", () => {
  const filters = parseContentFilters(
    new URLSearchParams(
      "categoria=3&categoria=1&categoria=3&categoria=-1&visibilidade=0&visibilidade=2&visibilidade=bad&status=deleted&status=ready&de=2026-02-30",
    ),
  );
  assert.deepEqual(filters.categoryIds, [1, 3]);
  assert.deepEqual(filters.privacy, [0, 2]);
  assert.deepEqual(filters.statuses, ["ready"]);
  assert.equal(filters.from, "");
});

test("server params, API params and pagination preserve the same filters", () => {
  const filters = parseContentFilters({
    nome: " Teste ",
    categoria: ["2", "1"],
    subcategoria: "3",
    status: ["ready", "processing"],
    de: "2026-09-23",
    ate: "2026-09-01",
  });
  assert.equal(filters.from, "2026-09-01");
  assert.equal(filters.to, "2026-09-23");
  const params = contentSearchParams("shorts", 4, filters);
  assert.deepEqual(parseContentFilters(params), filters);
  assert.equal(params.get("pagina"), "4");
  assert.equal(
    getContentPageHref("shorts", 4, filters),
    `/studio/conteudo?${params}`,
  );
  assert.notDeepEqual(
    queryKeys.studio.content.page("videos", 1, filters),
    queryKeys.studio.content.page("videos", 1, emptyContentFilters),
  );
});

const db = new Kysely<Database>({
  dialect: {
    createAdapter: () => new MysqlAdapter(),
    createDriver: () => new DummyDriver(),
    createIntrospector: (db) => new MysqlIntrospector(db),
    createQueryCompiler: () => new MysqlQueryCompiler(),
  },
});

test("combines families with AND, category alternatives with OR and no duplicate joins", () => {
  const filters = parseContentFilters({
    nome: "100%_!",
    categoria: "1",
    subcategoria: "2",
    visibilidade: ["0", "1"],
    status: ["ready", "processing"],
  });
  const query = filterStudioContent(db.selectFrom("videos"), filters);
  const listing = query.select("videos.id").limit(30).compile();
  const count = query.select(({ fn }) => fn.countAll().as("total")).compile();
  assert.match(listing.sql, / and exists \(select/);
  assert.match(
    listing.sql,
    /category_id` in \(\?\) or `links`.`subcategory_id` in \(\?\)/,
  );
  assert.deepEqual(listing.parameters.slice(0, -1), count.parameters);
  assert.equal(listing.parameters[0], "%100!%!_!!%");
  assert.equal(escapeLikeText("%_!"), "!%!_!!");
});

test("date range includes the last day and is independent of server timezone", () => {
  const filters = parseContentFilters({ de: "2026-09-23", ate: "2026-09-23" });
  const query = filterStudioContent(db.selectFrom("videos"), filters)
    .select("videos.id")
    .compile();
  assert.deepEqual(query.parameters, [
    Date.parse("2026-09-23T03:00:00Z") / 1000,
    Date.parse("2026-09-24T03:00:00Z") / 1000,
  ]);
  assert.match(query.sql, /`videos`.`time` >= \? and `videos`.`time` < \?/);
});

test("empty filters leave the existing query intact", () => {
  const query = db
    .selectFrom("videos")
    .where("videos.deleted_at", "is", null)
    .select("videos.id");
  assert.equal(
    filterStudioContent(query, emptyContentFilters).compile().sql,
    query.compile().sql,
  );
});
