import { expect, test } from "@playwright/test";

const routes = [
  ["/", "Дизайн-система Music Store"],
  ["/architecture/", "Архитектура и слои"],
  ["/caching/", "Кеширование и сессии"],
  ["/components/", "Компоненты"],
  ["/components/button/", "Button"],
  ["/foundations/colors/", "Цвета и темы"],
  ["/foundations/tokens/", "Токены дизайна"],
  ["/foundations/typography-spacing/", "Типографика и отступы"],
  ["/getting-started/", "Начало работы"],
  ["/patterns/", "Паттерны"],
  ["/principles/", "Принципы дизайн-системы"],
  ["/resources/releases/", "Релизы и статус"],
] as const;

test("экспорт открывает страницы и их внутренние ссылки", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  const links = new Set<string>();
  page.on("pageerror", (error) =>
    errors.push(`${page.url()}: ${error.message}`),
  );

  for (const [route, title] of routes) {
    expect((await page.goto(route))?.status(), route).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: title, exact: true }),
    ).toBeVisible();
    for (const href of await page
      .locator("a[href]")
      .evaluateAll((anchors) =>
        anchors.map((anchor) => (anchor as HTMLAnchorElement).href),
      )) {
      const url = new URL(href);
      if (url.origin === new URL(page.url()).origin) {
        links.add(url.pathname + url.search);
      }
    }
  }

  await Promise.all(
    [...links].map(async (href) => {
      const response = await request.get(href);
      expect(response.status(), href).toBe(200);
    }),
  );
  expect((await request.get("/missing-doc/")).status()).toBe(404);
  expect(errors).toEqual([]);
});

test("Pagefind находит русскоязычную страницу и открывает её", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("combobox").fill("Типографика");
  await page
    .getByRole("option")
    .filter({ hasText: "Типографика и отступы" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/foundations\/typography-spacing\/(?:#.*)?$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Типографика и отступы" }),
  ).toBeVisible();
});

test("выбор тёмной темы сохраняется после перезагрузки", async ({ page }) => {
  await page.goto("/getting-started/");
  await page.locator('button[title="Change theme"]:visible').click();
  await page.getByRole("option", { name: "Тёмная" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
});

test("каталог ведёт к Autodocs и Playground, а MDX — к исходнику", async ({
  page,
}) => {
  await page.goto("/components/");
  const card = page
    .locator(".docs-card")
    .filter({
      has: page.getByRole("heading", { name: "DropdownMenu", exact: true }),
    })
    .first();
  await expect(card.getByRole("link", { name: "Autodocs" })).toHaveAttribute(
    "href",
    /\?path=\/docs\/shared-ui-dropdownmenu--docs$/,
  );
  await expect(card.getByRole("link", { name: "Playground" })).toHaveAttribute(
    "href",
    /\?path=\/story\/shared-ui-dropdownmenu--playground$/,
  );

  await page.goto("/getting-started/");
  await expect(
    page.getByRole("link", { name: "Редактировать на GitHub" }),
  ).toHaveAttribute(
    "href",
    /\/blob\/main\/docs\/content\/getting-started\.mdx$/,
  );
});
