import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

import tokensJson from "../../config/tokens.json";

type JsonObject = { [key: string]: JsonObject | string };
type Metadata = { tokenSetOrder?: string[] };
type Theme = { name?: string; selectedTokenSets?: Record<string, string> };
interface ReferenceEdge {
  from: string;
  to: string;
}

const DRIFT_MESSAGE =
  "дизайн-сеты design/ расходятся с tokens.json — выполни npm run tokens:sync";
const METADATA_MESSAGE =
  "design/$metadata.json должен хранить порядок наборов токенов";
const THEMES_MESSAGE =
  "design/$themes.json должен описывать темы Light и Dark со всеми наборами";
const REFERENCE_MESSAGE =
  "ссылки дизайн-сета не резолвятся — выполни npm run tokens:sync";
const ORPHAN_MESSAGE =
  "наборы design/ и tokenSetOrder не совпадают — выполни npm run tokens:sync";

const EXPECTED_TOKEN_SETS = [
  "core",
  "semantic/light",
  "semantic/dark",
  "component",
] as const;

const RESERVED_DESIGN_FILES = new Set([
  "$metadata.json",
  "$themes.json",
  "components-manifest.json",
]);
const JSON_SUFFIX = ".json";
const REFERENCE_PATTERN = /\{([^}]+)\}/g;

// Тест лежит в src/shared/tests/unit/, а каталог design/ — в корне репозитория.
const TEST_DIR = resolve(fileURLToPath(import.meta.url), "..");
const REPO_ROOT = resolve(TEST_DIR, "..", "..", "..", "..");
const DESIGN_DIR = resolve(REPO_ROOT, "design");
const scriptUrl = pathToFileURL(
  resolve(REPO_ROOT, "scripts/tokens/sync-design.mjs"),
).href;
const {
  collectDifferences,
  loadDesignSource,
  loadHtmlSource,
  validateReferences,
} = (await import(/* @vite-ignore */ scriptUrl)) as {
  collectDifferences: (before: unknown, after: unknown) => string[];
  loadDesignSource: () => Promise<unknown>;
  loadHtmlSource: () => Promise<unknown>;
  validateReferences: (tree: unknown) => void;
};

function readDesignJson(relativePath: string): unknown {
  const filePath = resolve(DESIGN_DIR, relativePath);
  if (!existsSync(filePath)) {
    throw new Error(
      `design/${relativePath} не найден — выполни npm run tokens:sync`,
    );
  }
  return JSON.parse(readFileSync(filePath, "utf-8")) as unknown;
}

function collectTokenSetNames(directory: string, prefix = ""): string[] {
  const names: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = collectTokenSetNames(entryPath, `${prefix}${entry.name}/`);
      names.push(...nested);
      continue;
    }
    if (!entry.name.endsWith(JSON_SUFFIX)) continue;
    if (RESERVED_DESIGN_FILES.has(entry.name)) continue;
    names.push(`${prefix}${entry.name.slice(0, -JSON_SUFFIX.length)}`);
  }
  return names;
}

function listTokenSetNames(): string[] {
  if (!existsSync(DESIGN_DIR)) {
    throw new Error("каталог design/ не найден — выполни npm run tokens:sync");
  }
  return collectTokenSetNames(DESIGN_DIR).sort();
}

// Собранное дерево повторяет структуру tokens.json: core, semantic, component.
function buildDesignTree(): JsonObject {
  const core = readDesignJson("core.json") as JsonObject;
  const light = readDesignJson("semantic/light.json") as JsonObject;
  const dark = readDesignJson("semantic/dark.json") as JsonObject;
  const component = readDesignJson("component.json") as JsonObject;
  const semantic: JsonObject = { light, dark };
  return { core, semantic, component };
}

function collectReferenceEdges(
  node: JsonObject,
  prefix: string,
  edges: ReferenceEdge[],
): void {
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") continue;
    const tokenValue = value.$value;
    if (typeof tokenValue === "string") {
      for (const match of tokenValue.matchAll(REFERENCE_PATTERN)) {
        edges.push({ from: path, to: match[1] });
      }
      continue;
    }
    collectReferenceEdges(value, path, edges);
  }
}

function resolveTokenPath(tree: JsonObject, path: string): JsonObject | null {
  let current: JsonObject | string = tree;
  for (const key of path.split(".")) {
    if (typeof current === "string" || !(key in current)) return null;
    current = current[key];
  }
  return typeof current === "string" ? null : current;
}

function findReferenceCycle(edges: ReferenceEdge[]): string[] | null {
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    const targets = adjacency.get(edge.from) ?? [];
    targets.push(edge.to);
    adjacency.set(edge.from, targets);
  }

  const stack: string[] = [];
  const visited = new Set<string>();

  const walk = (node: string): string[] | null => {
    if (stack.includes(node)) {
      const start = stack.indexOf(node);
      return [...stack.slice(start), node];
    }
    if (visited.has(node)) return null;
    visited.add(node);
    stack.push(node);
    for (const target of adjacency.get(node) ?? []) {
      const cycle = walk(target);
      if (cycle) return cycle;
    }
    stack.pop();
    return null;
  };

  for (const node of adjacency.keys()) {
    const cycle = walk(node);
    if (cycle) return cycle;
  }
  return null;
}

function findBrokenReferences(tree: JsonObject): string[] {
  const edges: ReferenceEdge[] = [];
  collectReferenceEdges(tree, "", edges);

  const broken: string[] = [];
  for (const edge of edges) {
    const target = resolveTokenPath(tree, edge.to);
    if (!target) {
      broken.push(`${edge.from} → {${edge.to}}: путь не найден`);
      continue;
    }
    if (typeof target.$value !== "string") {
      broken.push(`${edge.from} → {${edge.to}}: ссылка ведёт на группу`);
    }
  }

  const cycle = findReferenceCycle(edges);
  if (cycle) {
    const chain = cycle.map((path) => `{${path}}`).join(" → ");
    broken.push(`циклическая ссылка: ${chain}`);
  }
  return broken;
}

describe("Синхронизация дизайн-сетов Tokens Studio и tokens.json", () => {
  it("собирает дизайн-сеты design/ ровно в текущий tokens.json", async () => {
    const assembled = await loadDesignSource();
    expect(assembled, DRIFT_MESSAGE).toEqual(tokensJson);
    expect(collectDifferences(tokensJson, assembled), DRIFT_MESSAGE).toEqual(
      [],
    );
  });

  it("собирает встроенный источник public/musiclab.html ровно в текущий tokens.json", async () => {
    const htmlTree = await loadHtmlSource();
    expect(() => validateReferences(htmlTree)).not.toThrow();
    expect(htmlTree, DRIFT_MESSAGE).toEqual(tokensJson);
  });

  it("обнаруживает изменение типа общей группы semantic", async () => {
    const drifted = {
      ...tokensJson,
      semantic: { ...tokensJson.semantic, $type: "number" },
    };
    expect(collectDifferences(drifted, await loadDesignSource())).toEqual([
      expect.stringContaining("semantic.$type:"),
    ]);
  });

  it("хранит порядок наборов токенов в design/$metadata.json", () => {
    const metadata = readDesignJson("$metadata.json") as Metadata;
    const expectedOrder = [
      "core",
      "semantic/light",
      "semantic/dark",
      "component",
    ];
    expect(metadata.tokenSetOrder, METADATA_MESSAGE).toEqual(expectedOrder);
  });

  it("описывает темы Light и Dark с выбором всех наборов", () => {
    const themes = readDesignJson("$themes.json") as Theme[];
    expect(Array.isArray(themes), THEMES_MESSAGE).toBe(true);

    const problems: string[] = [];
    for (const theme of themes) {
      const selected = theme.selectedTokenSets ?? {};
      for (const setName of EXPECTED_TOKEN_SETS) {
        const state = selected[setName];
        if (!Object.hasOwn(selected, setName)) {
          problems.push(`тема ${theme.name}: нет набора ${setName}`);
        } else if (state !== "enabled" && state !== "disabled") {
          problems.push(`тема ${theme.name}: набор ${setName} = ${state}`);
        }
      }
    }
    expect(problems, THEMES_MESSAGE).toEqual([]);

    const light = themes.find((theme) => theme.name === "Light");
    const dark = themes.find((theme) => theme.name === "Dark");
    expect(light, THEMES_MESSAGE).toBeDefined();
    expect(dark, THEMES_MESSAGE).toBeDefined();

    const lightSets = light?.selectedTokenSets ?? {};
    const darkSets = dark?.selectedTokenSets ?? {};
    expect(lightSets["semantic/light"], THEMES_MESSAGE).toBe("enabled");
    expect(lightSets["semantic/dark"], THEMES_MESSAGE).toBe("disabled");
    expect(darkSets["semantic/light"], THEMES_MESSAGE).toBe("disabled");
    expect(darkSets["semantic/dark"], THEMES_MESSAGE).toBe("enabled");
  });

  it("валидирует ссылки собранного дерева design/", () => {
    const broken = findBrokenReferences(buildDesignTree());
    const details = broken.join("; ");
    expect(broken, `${REFERENCE_MESSAGE}: ${details}`).toEqual([]);
  });

  it("не оставляет сирот среди наборов design/", () => {
    const designSets = listTokenSetNames();
    const metadata = readDesignJson("$metadata.json") as Metadata;
    const order = [...(metadata.tokenSetOrder ?? [])].sort();
    const expectedSets = [...EXPECTED_TOKEN_SETS].sort();

    expect(designSets, ORPHAN_MESSAGE).toEqual(order);
    expect(designSets, ORPHAN_MESSAGE).toEqual(expectedSets);
  });
});
