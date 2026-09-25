import assert from "node:assert/strict";
import test from "node:test";
import { safeAuthRedirect } from "../../lib/auth/options";
import { loginHref, safeReturnTo } from "../../lib/auth/return-to";
import { watchableVideoPrivacies } from "../../lib/home/video-access";

test("video destination survives login with query", () => {
  const path = "/categoria-okacast/watch?v=1226722454&autoplay=1";
  assert.equal(safeReturnTo(path), path);
  assert.equal(
    new URL(loginHref(path), "https://academia.test").searchParams.get(
      "returnTo",
    ),
    path,
  );
  assert.equal(
    safeAuthRedirect(path, "https://academia.test"),
    `https://academia.test${path}`,
  );
});
test("rejects external redirects and auth loops", () => {
  for (const value of [
    undefined,
    ["/studio"],
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/%2f%2fevil.test",
    "/%5cevil.test",
    "/login?returnTo=/login",
    "/api/auth/signout",
    "/a/../login",
    "/%zz",
    "/\n/evil.test",
  ])
    assert.equal(safeReturnTo(value), "/", String(value));
  assert.equal(loginHref(undefined), "/login");
  assert.equal(
    safeReturnTo("/studio/conteudo?pagina=2"),
    "/studio/conteudo?pagina=2",
  );
});
test("private is accessible by link and unlisted is admin-only", () => {
  assert.deepEqual(watchableVideoPrivacies(false), [0, 1]);
  assert.deepEqual(watchableVideoPrivacies(true), [0, 1, 2]);
});
