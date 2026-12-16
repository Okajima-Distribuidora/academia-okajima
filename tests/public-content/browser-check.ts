import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium, expect } from "@playwright/test";
import { encode } from "next-auth/jwt";
import { getPrisma } from "../../lib/db/prisma";
import { contentHref } from "../../lib/public-content/server";

export async function checkPublicContentBrowser(
  base: string,
  videoId: number,
  fileId: number,
  publicId: string,
) {
  const browser = await chromium.launch({
    channel: process.env.PUBLIC_CONTENT_TEST_BROWSER_CHANNEL,
    headless: true,
  });
  const db = getPrisma();
  let userId = 0;
  try {
    const guest = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await guest.route("https://player.vimeo.com/**", (route) => route.abort());
    const page = await guest.newPage();
    const telemetry: string[] = [];
    page.on("request", (request) => {
      if (
        /\/api\/(home\/(video-progress|watch-time|video-view)|library\/\d+\/reading)/.test(
          request.url(),
        )
      )
        telemetry.push(request.url());
    });
    await page.goto(`${base}${await contentHref("video", videoId)}`);
    await expect(
      page.getByRole("heading", { name: "Public test", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".home-topbar")).toBeVisible();
    const login = page.getByRole("link", { name: "Entrar", exact: true });
    await expect(login).toBeVisible();
    assert.equal(
      new URL((await login.getAttribute("href"))!, base).searchParams.get(
        "returnTo",
      ),
      await contentHref("video", videoId),
    );
    await expect(page.locator(".watch-player")).toBeVisible();
    await expect(
      page.getByRole("img", { name: "Academia Okajima", exact: true }),
    ).toBeVisible();
    const guestPlayerUrl = await page
      .locator(".watch-player iframe")
      .getAttribute("src");
    await expect(page.locator('[data-slot="sidebar"]')).toHaveCount(0);
    await expect(
      page.getByRole("group", { name: "Ações do vídeo" }),
    ).toHaveCount(0);
    await expect(page.getByLabel("Reprodução automática")).toHaveCount(0);
    await expect(
      page.getByRole("tab", { name: "Materiais complementares" }),
    ).toBeVisible();
    assert.equal(
      await page
        .locator('a[href="/"],a[href="/biblioteca"],a[href^="/studio"]')
        .count(),
      0,
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(login).toBeVisible();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.getByRole("tab", { name: "Materiais complementares" }).click();
    await expect(page.getByRole("link", { name: /Public PDF/ })).toBeVisible();
    await page.goto(`${base}/biblioteca/arquivo/${fileId}`);
    await expect(
      page.getByRole("heading", { name: "Public PDF", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Caminho do arquivo" }),
    ).toHaveCount(0);
    assert.deepEqual(telemetry, []);

    const key = randomUUID();
    const user = await db.users.create({
      data: {
        username: "Public access QA",
        codigorca: key.slice(0, 12),
        email: `qa-${key}@example.test`,
        active: 1,
        admin: 1,
      },
    });
    userId = user.id;
    const name = "academia-okajima.session-token";
    const token = await encode({
      secret: process.env.AUTH_SECRET!,
      salt: name,
      token: { sub: String(userId) },
      maxAge: 300,
    });
    const admin = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await admin.addCookies([
      { name, value: token, url: base, httpOnly: true, sameSite: "Lax" },
    ]);
    await admin.route("https://player.vimeo.com/**", (route) => route.abort());
    const editor = await admin.newPage();
    await editor.goto(`${base}/studio/conteudo/${publicId}`);
    await expect(
      editor.getByRole("heading", { name: "Detalhes do vídeo", exact: true }),
    ).toBeVisible();
    await editor.evaluate(() => window.scrollTo(0, 450));
    const topbar = await editor.locator(".home-topbar").boundingBox();
    const header = editor.locator("form > header");
    const box = await header.boundingBox();
    assert.ok(topbar && box && box.y >= topbar.y + topbar.height - 1);
    const hit = await header.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return element.contains(
        document.elementFromPoint(rect.left + rect.width / 2, rect.top + 10),
      );
    });
    assert.ok(hit, "Editor header must paint above scrolled content");
    const access = editor.getByRole("button", {
      name: "Alterar acesso sem login",
    });
    await expect(access).toContainText("Liberado");
    const visibility = await editor
      .getByRole("button", { name: "Alterar visibilidade do vídeo" })
      .boundingBox();
    const accessBox = await access.boundingBox();
    assert.ok(
      visibility &&
        accessBox &&
        accessBox.y >= visibility.y + visibility.height,
    );
    await access.click();
    await expect(
      editor.getByRole("radio", { name: "Qualquer pessoa com o link" }),
    ).toBeChecked();
    await editor.getByRole("radio", { name: "Somente com login" }).check();
    await editor.getByRole("button", { name: "Cancelar", exact: true }).click();
    await expect(access).toContainText("Liberado");
    await access.click();
    await editor.getByRole("radio", { name: "Somente com login" }).check();
    await editor.getByRole("button", { name: "Aplicar", exact: true }).click();
    await expect(access).toContainText("Exige login");
    await access.click();
    await editor
      .getByRole("radio", { name: "Qualquer pessoa com o link" })
      .check();
    await editor.getByRole("button", { name: "Aplicar", exact: true }).click();
    await expect(access).toContainText("Liberado");
    // The same URL restores the authenticated experience.
    await editor.goto(`${base}${await contentHref("video", videoId)}`);
    await expect(
      editor.getByRole("group", { name: "Ações do vídeo" }),
    ).toBeVisible();
    await expect(editor.locator(".home-topbar")).toBeVisible();
    await expect(editor.locator(".watch-player")).toBeVisible();
    assert.equal(
      await db.academy_video_progress.count({
        where: { user_id: userId, video_id: videoId },
      }),
      0,
    );
    await expect(
      editor.getByRole("tab", {
        name: "Materiais complementares",
        exact: true,
      }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(
      editor.getByText("Materiais recomendados", { exact: true }),
    ).toBeVisible();
    const privatePlayerUrl = new URL(
      (await editor.locator(".watch-player iframe").getAttribute("src"))!,
    );
    assert.equal(new URL(guestPlayerUrl!).pathname, privatePlayerUrl.pathname);
    assert.ok(await editor.locator('[data-slot="sidebar"]').count());

    await editor.goto(base);
    const ethicsLink = editor.getByRole("link", {
      name: "Código de ética",
      exact: true,
    });
    const ethicsSubcategory = await db.academy_subcategories.findFirst({
      where: { slug: "integracao-geral", category: { slug: "integracao" } },
    });
    assert.ok(ethicsSubcategory);
    const ethicsHref = `/biblioteca?category=${ethicsSubcategory.category_id}&subcategory=${ethicsSubcategory.id}`;
    await expect(ethicsLink).toHaveAttribute("href", ethicsHref);
    const materialsSection = editor.locator("ul.home-recent-track").filter({
      has: editor.locator(`a[href="/biblioteca/arquivo/${fileId}"]`),
    });
    const homeFile = materialsSection.locator(
      `a[href="/biblioteca/arquivo/${fileId}"]`,
    );
    await expect(homeFile).toBeVisible();
    assert.ok(
      await materialsSection.evaluate((section) => {
        const links = [...section.querySelectorAll("li > a")];
        const firstFile = links.findIndex((link) =>
          link.getAttribute("href")?.startsWith("/biblioteca/arquivo/"),
        );
        return (
          firstFile > 0 &&
          links
            .slice(firstFile)
            .every((link) =>
              link.getAttribute("href")?.startsWith("/biblioteca/arquivo/"),
            )
        );
      }),
    );
    const screenshotPrefix = process.env.PUBLIC_CONTENT_TEST_SCREENSHOT_PREFIX;
    if (screenshotPrefix)
      await materialsSection.screenshot({
        path: `${screenshotPrefix}-desktop.png`,
      });
    await ethicsLink.click();
    await expect(editor).toHaveURL(`${base}${ethicsHref}`, { timeout: 30_000 });
    await editor.goto(base);
    await editor.getByRole("button", { name: "Escuro", exact: true }).click();
    await expect(editor.locator("html")).toHaveClass(/\bdark\b/);
    await editor.setViewportSize({ width: 390, height: 844 });
    await expect(homeFile).toBeVisible();
    assert.ok(
      await editor.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    if (screenshotPrefix)
      await materialsSection.screenshot({
        path: `${screenshotPrefix}-mobile-dark.png`,
      });
  } finally {
    await browser.close();
    if (userId) await db.users.delete({ where: { id: userId } });
  }
}
