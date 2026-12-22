import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

interface DriftReport {
  checkedCount: number;
  errors: string[];
  warnings: string[];
}

interface DriftModule {
  loadComponentManifest: (rootDir: string) => Promise<{
    $schemaVersion: number;
    components: { id: string; file: string; htmlComponent: string | null }[];
  }>;
  checkComponentDrift: (options: {
    rootDir: string;
    htmlRelativePath?: string;
  }) => Promise<DriftReport>;
  inspectComponentCode: (sourceCode: string) => {
    slots: string[];
    variants: Record<string, string[]>;
  };
  inspectHtmlComponents: (htmlContent: string) => Set<string>;
}

const TEST_DIR = resolve(fileURLToPath(import.meta.url), "..");
const REPO_ROOT = resolve(TEST_DIR, "..", "..", "..", "..");
const scriptUrl = pathToFileURL(
  resolve(REPO_ROOT, "scripts/tokens/check-component-drift.mjs"),
).href;
const drift = (await import(scriptUrl)) as unknown as DriftModule;

describe("Структурный контракт компонентов Tokens Studio", () => {
  it("загружает манифест всех 19 примитивов из src/shared/ui", async () => {
    const manifest = await drift.loadComponentManifest(REPO_ROOT);
    const files = readdirSync(resolve(REPO_ROOT, "src/shared/ui"))
      .filter((file) => file.endsWith(".tsx"))
      .sort();

    expect(manifest.$schemaVersion).toBe(1);
    expect(manifest.components).toHaveLength(19);
    expect(manifest.components.map(({ id }) => `${id}.tsx`).sort()).toEqual(
      files,
    );
    expect(manifest.components.map(({ file }) => file).sort()).toEqual(
      files.map((file) => `src/shared/ui/${file}`),
    );
  });

  it("не находит расхождений в рабочей копии", async () => {
    expect(await drift.checkComponentDrift({ rootDir: REPO_ROOT })).toEqual({
      checkedCount: 19,
      errors: [],
      warnings: [],
    });
  });

  it("сообщает об отсутствующем HTML без ошибки для TSX", async () => {
    const report = await drift.checkComponentDrift({
      rootDir: REPO_ROOT,
      htmlRelativePath: "public/missing-musiclab.html",
    });

    expect(report.errors).toEqual([]);
    expect(report.warnings).toHaveLength(7);
    expect(report.warnings).toContain(
      'button: HTML-файл public/missing-musiclab.html отсутствует (data-component="button").',
    );
  });

  it("извлекает слоты и объединяет только группы variants из вызовов CVA", () => {
    const source = `
      // cva('', { variants: { ignored: { hidden: '' } } });
      const primary = cva(['base', '{'], {
        compoundVariants: [{ variants: { ignored: { hidden: '' } }, class: 'x' }],
        variants: {
          size: { sm: 'text-sm', lg: ['text-lg', { 'brace}': true }] },
          'visual-style': { 'semi-bold': 'font-semibold', plain: null },
        },
        defaultVariants: { size: 'unknown' },
      });
      const secondary = cva('', { variants: { size: { sm: '', xl: '' } } });
      const markup = <><div data-slot="root" /><span data-slot={'label'} />
        <div data-slot={dynamic} /><div data-slot="root" /></>;
      const other = React.createElement('span', { 'data-slot': 'indicator' });
    `;

    expect(drift.inspectComponentCode(source)).toEqual({
      slots: ["indicator", "label", "root"],
      variants: {
        size: ["lg", "sm", "xl"],
        "visual-style": ["plain", "semi-bold"],
      },
    });
  });

  it("извлекает уникальные имена из HTML-атрибутов", () => {
    const html = `
      <button data-component="button" title='data-component="ignored"'>OK</button>
      <input data-component = 'input' />
      <button data-component="button" data-component-name="ignored">Cancel</button>
      <!-- <span data-component="ignored"></span> -->
    `;

    expect(drift.inspectHtmlComponents(html)).toEqual(
      new Set(["button", "input"]),
    );
  });
});
