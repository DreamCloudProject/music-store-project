import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

interface StorybookIndexEntry {
  type: string;
  id: string;
  name: string;
  title: string;
  componentPath?: string;
}

const manifestPath = resolve("scripts/visual/visual-stories.json");
const indexPath = resolve("storybook-static/index.json");

const titles: string[] = JSON.parse(
  await readFile(manifestPath, "utf8"),
).components;

const indexSource = await readFile(indexPath, "utf8").catch(
  (error: unknown) => {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    throw new Error(
      'Storybook index missing. Run "npm run build-storybook" first.',
    );
  },
);
const index = JSON.parse(indexSource) as {
  entries: Record<string, StorybookIndexEntry>;
};

const stories = Object.values(index.entries).filter(
  (entry) => entry.type === "story" && titles.includes(entry.title),
);
const missingTitles = titles.filter(
  (title) => !stories.some((story) => story.title === title),
);

if (titles.length === 0 || missingTitles.length > 0) {
  throw new Error(
    `No Storybook stories for: ${missingTitles.join(", ") || "empty visual manifest"}`,
  );
}

test.describe("Storybook visual regression", () => {
  for (const story of stories) {
    test(
      `${story.title}: ${story.name}`,
      {
        annotation: {
          type: "visual-story",
          description: JSON.stringify({
            id: story.id,
            name: story.name,
            title: story.title,
            componentPath: story.componentPath,
          }),
        },
      },
      async ({ page }) => {
        const params = new URLSearchParams({ id: story.id, viewMode: "story" });
        await page.goto(`/iframe.html?${params}`);
        // Дожидаемся завершения рендера и play-функции Storybook.
        await page.waitForFunction((id) => {
          const render = (
            window as Window & {
              __STORYBOOK_PREVIEW__?: {
                currentRender?: { id: string; phase: string };
              };
            }
          ).__STORYBOOK_PREVIEW__?.currentRender;
          if (render?.id === id && render.phase === "errored") {
            throw new Error(`Storybook failed to render ${id}`);
          }
          return render?.id === id && render.phase === "finished";
        }, story.id);
        const root = page.locator("#storybook-root");
        await expect(root).toBeVisible();
        await expect(root.locator(":scope > *").first()).toBeVisible();
        await page.evaluate(async () => {
          await document.fonts.ready;
        });
        await expect(root).toHaveScreenshot(
          [`${encodeURIComponent(story.id)}.png`],
          {
            mask: [root.locator("[data-visual-ignore]")],
          },
        );
      },
    );
  }
});
