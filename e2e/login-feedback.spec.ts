import { expect as baseExpect, test } from "@playwright/test";

const expect = baseExpect.configure({ timeout: 30_000 });

const origin = process.env.NAVIGATION_TEST_ORIGIN ?? "http://localhost:3344";
test.use({ channel: process.env.NAVIGATION_TEST_CHANNEL ?? "msedge" });
test.setTimeout(120_000);
test.use({ actionTimeout: 30_000 });

for (const mobile of [false, true]) {
  test.describe(mobile ? "Login móvel" : "Login desktop", () => {
    test.use({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 900 },
    });

    for (const success of [true, false]) {
      test(
        success
          ? "mantém feedback até abrir o destino"
          : "libera nova tentativa após erro",
        async ({ page }) => {
          let navigationFeedback: unknown;
          await page.exposeFunction(
            "captureLoginFeedback",
            (value: unknown) => {
              navigationFeedback = value;
            },
          );
          await page.addInitScript(() => {
            window.addEventListener("beforeunload", () => {
              const button = document.querySelector<HTMLButtonElement>(
                'button[type="submit"]',
              );
              const progress = document.querySelector('[role="progressbar"]');
              const capture = (
                window as unknown as {
                  captureLoginFeedback: (value: unknown) => void;
                }
              ).captureLoginFeedback;
              capture({
                redirecting: button?.textContent?.includes("Redirecionando"),
                disabled: button?.disabled,
                busy: document.querySelector("form")?.getAttribute("aria-busy"),
                top: progress?.getBoundingClientRect().top,
              });
            });
          });
          let releaseAuth = () => {};
          let releasePage = () => {};
          const authGate = new Promise<void>((resolve) => {
            releaseAuth = resolve;
          });
          const pageGate = new Promise<void>((resolve) => {
            releasePage = resolve;
          });
          let submissions = 0;
          await page.route("**/api/auth/**", async (route) => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith("/providers")) {
              await route.fulfill({
                json: {
                  credentials: { id: "credentials", type: "credentials" },
                },
              });
            } else if (path.endsWith("/csrf")) {
              await route.fulfill({ json: { csrfToken: "test-token" } });
            } else if (path.endsWith("/callback/credentials")) {
              submissions++;
              await authGate;
              await route.fulfill({
                status: success ? 200 : 401,
                json: {
                  url: success
                    ? `${origin}/feedback-destination`
                    : `${origin}/login?error=CredentialsSignin`,
                },
              });
            } else {
              await route.fulfill({ json: null });
            }
          });
          await page.route(`${origin}/feedback-destination`, async (route) => {
            await pageGate;
            await route.fulfill({
              contentType: "text/html",
              body: "<h1>Destino aberto</h1>",
            });
          });
          try {
            await page.goto(`${origin}/login?returnTo=/feedback-destination`, {
              waitUntil: "domcontentloaded",
            });
            // Wait for hydration before filling or submitting the server HTML.
            await expect
              .poll(() =>
                page.evaluate(() => {
                  const form = document.querySelector("form");
                  return (
                    form &&
                    Object.keys(form).some((key) =>
                      key.startsWith("__reactProps"),
                    )
                  );
                }),
              )
              .toBeTruthy();
            await page
              .getByLabel("RCA ou e-mail", { exact: true })
              .fill("feedback@example.com");
            await page
              .getByLabel("Senha", { exact: true })
              .fill("test-password");
            await page
              .getByRole("button", { name: "Entrar", exact: true })
              .click();
            const form = page.getByRole("form", { name: "Entrar na Academia" });
            const loading = page.getByRole("progressbar", {
              name: "Carregando página",
            });
            await expect(form).toHaveAttribute("aria-busy", "true");
            await expect(
              page.getByRole("button", { name: /Entrando/ }),
            ).toBeDisabled();
            await form.dispatchEvent("submit");
            releaseAuth();
            if (success) {
              // Capture feedback before the browser leaves the login document.
              await expect
                .poll(() => navigationFeedback)
                .toEqual({
                  redirecting: true,
                  disabled: true,
                  busy: "true",
                  top: 0,
                });
              releasePage();
              await expect(
                page.getByRole("heading", { name: "Destino aberto" }),
              ).toBeVisible();
            } else {
              await expect(form.getByRole("alert")).toContainText(
                "RCA/e-mail ou senha inválidos",
              );
              await expect(
                page.getByRole("button", { name: "Entrar", exact: true }),
              ).toBeEnabled();
              await expect(form).toHaveAttribute("aria-busy", "false");
              await expect(
                page.getByLabel("Senha", { exact: true }),
              ).toBeEmpty();
              await expect(
                page.getByLabel("Senha", { exact: true }),
              ).toBeFocused();
            }
            await expect(loading).toHaveCount(0);
            expect(submissions).toBe(1);
          } finally {
            releaseAuth();
            releasePage();
          }
        },
      );
    }
  });
}
