import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { publicIdentity } from "../../lib/auth/identity";
import { createBackgroundThemeSaver } from "../../lib/theme/background-save";
import {
  initialTheme,
  isAcademiaTheme,
  type Theme,
} from "../../lib/theme/contracts";

test("legacy and unchosen accounts start light, regardless of visitor choice", () => {
  assert.equal(initialTheme({}, "dark"), "light");
  assert.equal(initialTheme({ themePreference: "light" }, "dark"), "light");
  assert.equal(initialTheme(null, undefined), "light");
  assert.equal(initialTheme(null, "invalid"), "light");
  assert.equal(initialTheme(null, "dark"), "dark");
  assert.equal(initialTheme({ themePreference: "dark" }, "light"), "dark");
  assert.equal(initialTheme({ themePreference: "system" }, "dark"), "system");
  for (const invalid of [null, undefined, "white", "", {}, ["dark"]]) {
    assert.equal(isAcademiaTheme(invalid), false);
  }
});

test("the live account identity carries the persisted theme", () => {
  const identity = publicIdentity({
    id: 41,
    username: "Academia",
    codigorca: "41",
    email: "0",
    active: 1,
    admin: 0,
    two_factor: 0,
    theme_preference: "dark",
  });
  assert.equal(identity.themePreference, "dark");
});

test("background saving returns immediately and the latest rapid choice wins", async () => {
  const written: Theme[] = [];
  const resolvers: Array<() => void> = [];
  const save = createBackgroundThemeSaver(async (theme) => {
    written.push(theme);
    await new Promise<void>((resolve) => resolvers.push(resolve));
  });
  assert.equal(save("dark"), undefined);
  save("system");
  save("light");
  assert.deepEqual(written, ["dark"]);
  resolvers.shift()?.();
  await setImmediate();
  assert.deepEqual(written, ["dark", "light"]);
  resolvers.shift()?.();
  await setImmediate();
  save("system");
  assert.deepEqual(written, ["dark", "light", "system"]);
  resolvers.shift()?.();
  await setImmediate();
});

test("a failed background save does not discard newer choices or stop future saves", async () => {
  const written: Theme[] = [];
  let rejectFirst: ((error: Error) => void) | undefined;
  const save = createBackgroundThemeSaver(async (theme) => {
    written.push(theme);
    if (written.length === 1)
      await new Promise<void>((_, reject) => {
        rejectFirst = reject;
      });
  });
  save("dark");
  save("light");
  rejectFirst?.(new Error("offline"));
  await setImmediate();
  assert.deepEqual(written, ["dark", "light"]);
  save("system");
  await setImmediate();
  assert.deepEqual(written, ["dark", "light", "system"]);
});
