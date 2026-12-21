import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

async function openMockupLogin(page: Page) {
  await page.goto("/musiclab.html");
  await page.locator("#panel-toggle").check();
  await page.locator("#tab-1").check();
  await page.locator("#panel-toggle").uncheck();
  return page.locator(".page_auth .auth-form");
}

test.describe("Design drift: эмуляция макета musiclab.html", () => {
  test("макет загружается и содержит встроенный источник токенов #design-tokens", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    const response = await page.goto("/musiclab.html");
    expect(response?.ok()).toBe(true);

    const source = page.locator(
      'script#design-tokens[type="application/json"]',
    );
    await expect(source).toBeAttached();
    const tokens: unknown = JSON.parse((await source.textContent()) ?? "");

    expect(tokens).toHaveProperty("core");
    expect(tokens).toHaveProperty("semantic.light");
    expect(tokens).toHaveProperty("semantic.dark");
    expect(tokens).toHaveProperty("component");
    expect(pageErrors).toEqual([]);
  });

  test("макет размечен структурными маркерами data-component", async ({
    page,
  }) => {
    const form = await openMockupLogin(page);
    await expect(
      form.locator('input[data-component="input"][aria-label="Логин"]'),
    ).toBeVisible();
    await expect(
      form.locator('input[data-component="input"][aria-label="Пароль"]'),
    ).toBeVisible();
    await expect(
      form
        .locator('button[data-component="button"]')
        .getByText("Войти", { exact: true }),
    ).toBeVisible();
  });

  test("снимок контролов макета сохраняется как артефакт для визуальной сверки", async ({
    page,
  }, testInfo) => {
    const form = await openMockupLogin(page);
    await expect(form).toBeVisible();
    const bounds = await form.boundingBox();
    expect(bounds?.width ?? 0).toBeGreaterThan(0);
    expect(bounds?.height ?? 0).toBeGreaterThan(0);

    const path = testInfo.outputPath("musiclab-auth-form.png");
    await form.screenshot({ path, animations: "disabled" });
    await testInfo.attach("musiclab-auth-form", {
      path,
      contentType: "image/png",
    });
  });

  // Активировать после ручного разрешения C1, C17, T1, T2, S2 в DESIGN_DRIFT.md.
  test.fixme("сверка спорных визуальных расхождений (DESIGN_DRIFT.md: C1, C17, T1, T2, S2)", async ({
    page,
  }) => {
    const readCard = (card: Locator) =>
      card.evaluate((element) => {
        const { width, height } = element.getBoundingClientRect();
        return {
          width,
          height,
          fontFamily: getComputedStyle(element).fontFamily,
        };
      });

    // Сравниваем вычисленный фон страницы, не закрепляя спорные #0b0b0b и #181818.
    const readBackground = () =>
      page
        .locator("body")
        .evaluate((body) => getComputedStyle(body).backgroundColor);

    const mockupCard = await openMockupLogin(page);
    const mockupStyle = await readCard(mockupCard);
    const mockupBackground = await readBackground();
    await expect.soft(mockupCard).toHaveScreenshot("musiclab-auth-card.png");

    await page.goto("/sign-in");
    const appCard = page
      .getByRole("img", { name: "MusicLab", exact: true })
      .locator("..");
    await expect(appCard).toBeVisible();
    expect.soft(await readBackground()).toBe(mockupBackground);
    expect.soft(await readCard(appCard)).toEqual(mockupStyle);
    await expect.soft(appCard).toHaveScreenshot("app-auth-card.png");
  });
});
