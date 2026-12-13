import { expect, test } from "@playwright/test";

const origin = process.env.THEME_TEST_ORIGIN ?? "http://localhost:3344";
const cookieName = "academia-okajima-theme";

test.use({ channel: process.env.THEME_TEST_CHANNEL });

for (const theme of ["light", "dark"] as const) {
  test(`${theme} login and image render without JavaScript`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      if (theme === "dark")
        await context.addCookies([
          { name: cookieName, value: theme, url: origin },
        ]);
      const page = await context.newPage();
      await page.goto(`${origin}/login`);
      await expect(page).toHaveTitle(/Entrar/);
      await expect(
        page.getByRole("form", { name: "Entrar na Academia" }),
      ).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      if (theme === "dark")
        await expect(page.locator("html")).toHaveClass(/\bdark\b/);
      else await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
      const image = page.locator('img[src*="mosaic"]');
      await expect(image).toBeVisible();
      await expect
        .poll(() =>
          image.evaluate(
            (element: HTMLImageElement) =>
              element.complete && element.naturalWidth > 0,
          ),
        )
        .toBe(true);
      // The final image must not wait for Next/Image's JS placeholder removal.
      await expect(image).not.toHaveAttribute("style", /background-image/);
      await expect(
        page.locator('link[rel="preload"][as="image"][href*="mosaic"]'),
      ).toHaveCount(1);
    } finally {
      await context.close();
    }
  });
}

test("legacy storage is ignored; a visitor's new choice survives reload", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem("academia-okajima-theme", "dark"),
  );
  await page.goto(`${origin}/login`);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const dark = page.getByRole("button", { name: "Escuro", exact: true });
  await expect(dark).toBeEnabled();
  await dark.click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(dark).toHaveAttribute("aria-pressed", "true");
  expect(
    (await context.cookies()).find((cookie) => cookie.name === cookieName)
      ?.value,
  ).toBe("dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(dark).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("system resolves before hydration and follows later device changes", async ({
  browser,
}) => {
  const context = await browser.newContext({ colorScheme: "dark" });
  try {
    await context.addCookies([
      { name: cookieName, value: "system", url: origin },
    ]);
    const page = await context.newPage();
    // Block hydration bundles: only the inline head bootstrap may run.
    await page.route("**/_next/static/**/*.js*", (route) => route.abort());
    await page.goto(`${origin}/login`);
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
    await page.unroute("**/_next/static/**/*.js*");
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Sistema", exact: true }),
    ).toBeEnabled();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  } finally {
    await context.close();
  }
});

test("mobile login keeps the theme selector and form visible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/login`);
  await expect(
    page.getByRole("form", { name: "Entrar na Academia" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Escuro", exact: true }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
