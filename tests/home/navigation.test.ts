import assert from "node:assert/strict";
import { test } from "node:test";
import {
  categoryHref,
  categorySubcategoryHref,
  ethicsLibraryHref,
  getHomeSection,
  homeSectionHref,
  homeSections,
  normalizeHomeSearch,
  videoWatchHref,
} from "../../lib/home/navigation";
import { absoluteSiteUrl } from "../../lib/site-url";

test("ethics shortcut resolves the classification IDs in each environment", () => {
  for (const [categoryId, subcategoryId] of [
    ["3", "15"],
    ["8", "32"],
  ]) {
    assert.equal(
      ethicsLibraryHref([
        {
          id: categoryId,
          slug: "integracao",
          label: "Integração",
          description: null,
          anchorId: "categoria-integracao",
          subcategories: [
            {
              id: subcategoryId,
              categoryId,
              slug: "integracao-geral",
              label: "Integração Geral",
              description: null,
            },
          ],
        },
      ]),
      `/biblioteca?category=${categoryId}&subcategory=${subcategoryId}`,
    );
  }
  assert.equal(ethicsLibraryHref([]), "/biblioteca");
});

test("site URL: aceita domínio sem protocolo ao gerar o link do vídeo", (t) => {
  const previousUrl = process.env.APP_URL;
  t.after(() => {
    if (previousUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousUrl;
  });
  const path = videoWatchHref(
    { slug: "integracao" },
    { vimeoId: "1131716018" },
  );
  for (const configuredUrl of [
    "teste.academia.okajima.com.br",
    "https://teste.academia.okajima.com.br",
    "  teste.academia.okajima.com.br/  ",
    "https://teste.academia.okajima.com.br/studio",
  ]) {
    process.env.APP_URL = configuredUrl;
    assert.equal(
      absoluteSiteUrl(path),
      "https://teste.academia.okajima.com.br/categoria-integracao/watch?v=1131716018",
    );
  }
});

test("site URL: preserva HTTP local e rejeita protocolos não suportados", (t) => {
  const previousUrl = process.env.APP_URL;
  t.after(() => {
    if (previousUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousUrl;
  });
  process.env.APP_URL = "http://localhost:3344";
  assert.equal(absoluteSiteUrl("/studio"), "http://localhost:3344/studio");
  process.env.APP_URL = "ftp://academia.example.com";
  assert.throws(() => absoluteSiteUrl("/studio"), /HTTP ou HTTPS/);
  delete process.env.APP_URL;
  assert.equal(absoluteSiteUrl("/studio"), "http://localhost:3344/studio");
});

test("home: mantém a ordem e os destinos solicitados", () => {
  assert.deepEqual(
    homeSections.map(({ label }) => label),
    ["Home", "Categoria", "Shorts", "Biblioteca"],
  );
  for (const section of homeSections) {
    assert.equal(getHomeSection(section.id).id, section.id);
    assert.ok(homeSectionHref(section.id).startsWith("/"));
  }
});

test("home: seções inválidas retornam ao início, sem destinos externos", () => {
  for (const value of [
    undefined,
    null,
    "",
    "unknown",
    "https://example.com",
    "__proto__",
  ]) {
    assert.equal(getHomeSection(value).id, "home");
  }
  assert.equal(homeSectionHref("home"), "/");
  assert.equal(homeSectionHref("categoria"), "/?secao=categoria");
  assert.equal(homeSectionHref("biblioteca"), "/biblioteca");
  assert.equal(categoryHref({ slug: "vendas" }), "/categoria-vendas");
  assert.equal(
    categoryHref({ slug: "integração" }),
    "/categoria-integra%C3%A7%C3%A3o",
  );
  assert.equal(
    categorySubcategoryHref({ slug: "vendas" }, { id: "subcategory 10" }),
    "/categoria-vendas?subcategoria=subcategory%2010",
  );
  assert.equal(
    categorySubcategoryHref(
      { slug: "vendas" },
      { id: "subcategory 10" },
      false,
    ),
    "/categoria-vendas",
  );
  assert.equal(
    videoWatchHref({ slug: "vendas" }, { vimeoId: "1131716018" }),
    "/categoria-vendas/watch?v=1131716018",
  );
  assert.equal(
    videoWatchHref({ slug: "vendas" }, { vimeoId: null }),
    "/categoria-vendas",
  );
});

test("home: busca normalizada, limitada e sem interpretar conteúdo como HTML", () => {
  assert.equal(normalizeHomeSearch(undefined), "");
  assert.equal(normalizeHomeSearch(null), "");
  assert.equal(normalizeHomeSearch("   "), "");
  assert.equal(
    normalizeHomeSearch("  integração e vendas  "),
    "integração e vendas",
  );
  assert.equal(normalizeHomeSearch("x".repeat(121)).length, 120);
  assert.equal(
    normalizeHomeSearch("<script>alert(1)</script>"),
    "<script>alert(1)</script>",
  );
});
