import { expect, test } from "@playwright/test";
import { createConnection } from "mysql2/promise";
import { encode } from "next-auth/jwt";

const origin = process.env.NAVIGATION_TEST_ORIGIN ?? "http://localhost:3344";

test.use({ channel: process.env.NAVIGATION_TEST_CHANNEL ?? "msedge" });
test.setTimeout(120_000);

for (const mobile of [false, true]) {
  test.describe(mobile ? "Android" : "Desktop", () => {
    test.use({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
    });

    test.beforeEach(async ({ context }) => {
      test.skip(
        !process.env.AUTH_SECRET || !process.env.DATABASE_URL,
        "Configure o ambiente local de testes.",
      );
      expect(new URL(origin).hostname).toBe("localhost");
      const databaseUrl = process.env.DATABASE_URL as string;
      expect(new URL(databaseUrl).pathname).toBe("/academia_local");
      const connection = await createConnection(databaseUrl);
      let userId = "";
      try {
        const [rows] = await connection.query(
          "SELECT id FROM users WHERE username = 'admin' AND active = 1 AND admin = 1 LIMIT 1",
        );
        userId = String((rows as Array<{ id: number }>)[0]?.id ?? "");
        expect(userId).not.toBe("");
      } finally {
        await connection.end();
      }
      // Auth callbacks still revalidate this identity against the local DB.
      const name = "academia-okajima.session-token";
      const value = await encode({
        secret: process.env.AUTH_SECRET as string,
        salt: name,
        token: { sub: userId },
        maxAge: 300,
      });
      await context.addCookies([
        { name, value, url: origin, httpOnly: true, sameSite: "Lax" },
      ]);
    });

    if (mobile) {
      test("menu móvel mantém o feedback quando a sidebar fecha", async ({
        page,
      }) => {
        await page.goto(`${origin}/`);
        await page
          .getByRole("button", { name: "Abrir menu lateral", exact: true })
          .click();
        let release: () => void = () => {};
        const gate = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route(
          (url) =>
            url.pathname === "/biblioteca" && url.searchParams.has("_rsc"),
          async (route) => {
            await gate;
            await route.continue();
          },
        );
        try {
          await page
            .getByRole("link", { name: "Biblioteca", exact: true })
            .click();
          const loading = page.getByRole("progressbar", {
            name: "Carregando página",
          });
          await expect(loading).toBeVisible();
          release();
          await page.waitForURL("**/biblioteca");
          await expect(loading).not.toBeVisible();
          await expect(
            page.getByRole("heading", { name: "Biblioteca", exact: true }),
          ).toBeVisible();
        } finally {
          release();
        }
      });
    }

    test("troca de página mostra barra superior sem bloquear o conteúdo", async ({
      page,
    }) => {
      await page.goto(`${origin}/admin/usuarios`);
      const create = page.getByRole("link", { name: "Criar novo usuário" });
      await expect(create).toBeVisible();
      let release: () => void = () => {};
      const responseGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(
        (url) =>
          url.pathname === "/admin/usuarios/novo" &&
          url.searchParams.has("_rsc"),
        async (route) => {
          await responseGate;
          await route.continue();
        },
      );
      try {
        await create.click();
        const loading = page.getByRole("progressbar", {
          name: "Carregando página",
        });
        await expect(loading).toBeVisible();
        await expect(loading).not.toHaveAttribute("aria-valuenow");
        const bounds = await loading.boundingBox();
        expect(bounds?.y).toBe(0);
        expect(bounds?.height).toBe(3);
        expect(bounds?.width).toBe(page.viewportSize()?.width);
        await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCount(
          0,
        );
        await expect(
          page.getByRole("button", { name: /menu lateral/ }),
        ).toBeEnabled();
        expect(
          await loading.evaluate(
            (node) => getComputedStyle(node).pointerEvents,
          ),
        ).toBe("none");
        release();
        await page.waitForURL("**/admin/usuarios/novo");
        await expect(loading).not.toBeVisible();
        await expect(
          page.getByRole("button", { name: "Criar usuário", exact: true }),
        ).toBeVisible();
        await page.goBack();
        await expect(
          page.getByRole("heading", { name: "Usuários", exact: true }),
        ).toBeVisible();
        await expect(loading).not.toBeVisible();
      } finally {
        release();
      }
    });

    test("filtro de dados usa skeleton sem ativar a barra de navegação", async ({
      page,
    }) => {
      await page.goto(`${origin}/studio/biblioteca`);
      await expect(page.getByLabel("Nome", { exact: true })).toBeVisible();
      let release: () => void = () => {};
      const responseGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(
        (url) =>
          url.pathname === "/api/studio/library" &&
          url.searchParams.get("name") === "navigation-loading-test",
        async (route) => {
          await responseGate;
          await route.continue();
        },
      );
      try {
        await page
          .getByLabel("Nome", { exact: true })
          .fill("navigation-loading-test");
        await page
          .getByRole("button", { name: "Aplicar", exact: true })
          .click();
        const skeleton = page.getByRole("status", {
          name: "Carregando arquivos",
        });
        await expect(skeleton).toBeVisible();
        await expect(
          skeleton.locator('[data-slot="skeleton"]').first(),
        ).toBeVisible();
        await expect(
          page.getByRole("progressbar", { name: "Carregando página" }),
        ).toHaveCount(0);
        const loaded = page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === "/api/studio/library" &&
            new URL(response.url()).searchParams.get("name") ===
              "navigation-loading-test",
        );
        release();
        await loaded;
        await expect(skeleton).not.toBeVisible();
        await expect(
          page.getByText("Nenhum arquivo encontrado", { exact: true }),
        ).toBeVisible();
      } finally {
        release();
      }
    });
  });
}
