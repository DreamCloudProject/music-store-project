import { expect, test } from "@playwright/test";

import { semanticTokens } from "@/shared/config";

for (const theme of ["light", "dark"] as const) {
  test(`Сгенерированные токены подключены к CSS: ${theme}`, async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate((theme) => {
      document.documentElement.classList.toggle("dark", theme === "dark");
      const probe = document.createElement("div");
      probe.id = "design-token-probe";
      probe.className = "bg-app-bg text-fg rounded-auth";
      document.body.append(probe);
    }, theme);

    const probe = page.locator("#design-token-probe");
    const rgb = (hex: string) =>
      `rgb(${[1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(", ")})`;
    await expect(probe).toHaveCSS(
      "background-color",
      rgb(semanticTokens[theme].appBg),
    );
    await expect(probe).toHaveCSS("color", rgb(semanticTokens[theme].fg));
    await expect(probe).toHaveCSS("border-radius", "6px");

    // Изменение базового токена должно доходить до семантического без пересборки CSS.
    await page.evaluate((theme) => {
      document.documentElement.style.setProperty(
        theme === "dark" ? "--core-color-neutral-950" : "--core-color-white",
        "#123456",
      );
    }, theme);
    await expect(probe).toHaveCSS("background-color", "rgb(18, 52, 86)");
  });
}
