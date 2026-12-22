/**
 * Синхронизация дизайн-токенов: эмулированный Tokens Studio/Figma → tokens.json.
 *
 * Источник выбирается через --source=design|html|figma или DESIGN_SOURCE:
 *   design (по умолчанию) — каталог design/ с наборами токенов;
 *   html — JSON из тега <script id="design-tokens"> в DESIGN_HTML_PATH
 *     (по умолчанию public/musiclab.html);
 *   figma — Figma REST API через scripts/tokens/figma-adapter.mjs
 *     (нужны переменные FIGMA_FILE_KEY и FIGMA_TOKEN).
 *
 * Запуск:
 *   node scripts/tokens/sync-design.mjs          — обновить tokens.json;
 *   node scripts/tokens/sync-design.mjs --check  — проверить актуальность.
 */
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import process from "node:process";
import console from "node:console";
import { transformFigmaVariablesToDtcg } from "./figma-adapter.mjs";

const root = process.env.DESIGN_PROJECT_ROOT || process.cwd();
const targetPath = resolve(root, "src/shared/config/tokens.json");
const targetLabel = "src/shared/config/tokens.json";
const check = process.argv.includes("--check");
const updateHtml = process.argv.includes("--update-html");
const sourceArg = process.argv
  .find((argument) => argument.startsWith("--source="))
  ?.slice("--source=".length);
const source = (sourceArg ?? process.env.DESIGN_SOURCE ?? "design")
  .trim()
  .toLowerCase();
const maxReportedDifferences = 20;
const htmlLabel = process.env.DESIGN_HTML_PATH || "public/musiclab.html";
const htmlPath = resolve(root, htmlLabel);

// Наборы токенов: идентификатор набора → файл в design/ и ветка дерева.
const SET_DEFINITIONS = [
  { id: "core", file: "core.json", group: "core" },
  {
    id: "semantic/light",
    file: "semantic/light.json",
    group: "semantic",
    theme: "light",
  },
  {
    id: "semantic/dark",
    file: "semantic/dark.json",
    group: "semantic",
    theme: "dark",
  },
  { id: "component", file: "component.json", group: "component" },
];

// Синонимы идентификаторов наборов: Figma и Tokens Studio по-разному их называют.
const SET_ID_ALIASES = new Map([
  ["core", "core"],
  ["component", "component"],
  ["light", "semantic/light"],
  ["semantic/light", "semantic/light"],
  ["semantic-light", "semantic/light"],
  ["dark", "semantic/dark"],
  ["semantic/dark", "semantic/dark"],
  ["semantic-dark", "semantic/dark"],
]);

const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isToken = (node) => isPlainObject(node) && "$value" in node;

function formatValue(value) {
  if (value === undefined) return "нет";
  return JSON.stringify(value);
}

async function readJson(path, label) {
  let raw;
  try {
    raw = await readFile(path, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error(`Файл не найден: ${label}`);
    }
    throw new Error(`Не удалось прочитать ${label}: ${error.message}`);
  }
  try {
    return JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`Не удалось разобрать JSON в ${label}: ${error.message}`);
  }
}

function normalizeSetId(id) {
  const normalized = String(id).trim().toLowerCase().replace(/\\/g, "/");
  return SET_ID_ALIASES.get(normalized) ?? normalized;
}

// Проверяем $metadata.json: tokenSetOrder должен перечислять ровно 4 набора.
function validateMetadata(metadata) {
  if (!isPlainObject(metadata)) {
    throw new Error("design/$metadata.json должен содержать объект.");
  }
  const order = metadata.tokenSetOrder;
  if (!Array.isArray(order)) {
    throw new Error("design/$metadata.json: отсутствует массив tokenSetOrder.");
  }
  if (order.length !== SET_DEFINITIONS.length) {
    throw new Error(
      `design/$metadata.json: tokenSetOrder должен содержать ровно ${SET_DEFINITIONS.length} набора, получено ${order.length}.`,
    );
  }
  const ids = order.map(normalizeSetId);
  if (new Set(ids).size !== ids.length) {
    throw new Error("design/$metadata.json: tokenSetOrder содержит повторы.");
  }
  const missing = SET_DEFINITIONS.filter(
    (definition) => !ids.includes(definition.id),
  ).map((definition) => definition.id);
  if (missing.length > 0) {
    throw new Error(
      `design/$metadata.json: в tokenSetOrder нет наборов: ${missing.join(", ")}.`,
    );
  }
}

// Собираем список включённых наборов темы: поддерживаем объект и массив.
function enabledSetIds(selected) {
  const entries = Array.isArray(selected)
    ? selected.map((id) => [id, true])
    : isPlainObject(selected)
      ? Object.entries(selected)
      : [];
  const ids = new Set();
  for (const [id, state] of entries) {
    if (state === true || state === "enabled" || state === "source") {
      ids.add(normalizeSetId(id));
    }
  }
  return ids;
}

// Проверяем $themes.json: есть темы Light и Dark, у каждой включены
// нужные наборы (Light: core, semantic/light, component; Dark: core,
// semantic/dark, component), а противоположная semantic-тема отключена.
const THEME_REQUIREMENTS = new Map([
  [
    "light",
    {
      enabled: ["core", "semantic/light", "component"],
      disabled: ["semantic/dark"],
    },
  ],
  [
    "dark",
    {
      enabled: ["core", "semantic/dark", "component"],
      disabled: ["semantic/light"],
    },
  ],
]);

function validateThemeSelection(name, selected, requirement) {
  if (!isPlainObject(selected) && !Array.isArray(selected)) {
    throw new Error(
      `design/$themes.json: у темы «${name}» поле selectedTokenSets должно быть объектом или массивом.`,
    );
  }
  const enabled = enabledSetIds(selected);
  for (const id of requirement.enabled) {
    if (!enabled.has(id)) {
      throw new Error(
        `design/$themes.json: тема «${name}» не включает набор ${id}.`,
      );
    }
  }
  for (const id of requirement.disabled) {
    if (enabled.has(id)) {
      throw new Error(
        `design/$themes.json: тема «${name}» не должна включать набор ${id}.`,
      );
    }
  }
}

function validateThemes(themes) {
  if (!Array.isArray(themes) || themes.length === 0) {
    throw new Error("design/$themes.json должен содержать массив тем.");
  }
  for (const [key, requirement] of THEME_REQUIREMENTS) {
    const theme = themes.find((candidate) => {
      const name = isPlainObject(candidate)
        ? String(candidate.name ?? candidate.id ?? "")
        : "";
      return name.trim().toLowerCase() === key;
    });
    if (!theme) {
      throw new Error(`design/$themes.json: нет темы «${key}».`);
    }
    const name = String(theme.name ?? theme.id ?? key);
    validateThemeSelection(name, theme.selectedTokenSets, requirement);
  }
}

// Разбираем набор: снимаем возможную обёртку и отделяем метаданные группы.
function normalizeSet(content, definition) {
  if (!isPlainObject(content)) {
    throw new Error(`Набор ${definition.id} должен содержать объект.`);
  }
  let body = content;
  const wrapper = definition.theme ?? definition.group;
  if (Object.keys(body).length === 1 && isPlainObject(body[wrapper])) {
    body = body[wrapper];
  }
  const metadata = {};
  for (const key of ["$type", "$description"]) {
    if (typeof body[key] === "string") metadata[key] = body[key];
  }
  const tokens = { ...body };
  delete tokens.$type;
  delete tokens.$description;
  return { metadata, tokens };
}

// Наборы light и dark описывают одну группу semantic: типы не должны расходиться.
function mergeGroupMetadata(light, dark) {
  const merged = { ...light };
  for (const [key, value] of Object.entries(dark)) {
    if (key in merged && merged[key] !== value) {
      throw new Error(
        `Наборы semantic/light и semantic/dark задают разные ${key} для группы semantic.`,
      );
    }
    merged[key] = value;
  }
  return merged;
}

function assembleTree(sets) {
  const core = sets.get("core");
  const light = sets.get("semantic/light");
  const dark = sets.get("semantic/dark");
  const component = sets.get("component");
  return {
    core: { ...core.metadata, ...core.tokens },
    semantic: {
      ...mergeGroupMetadata(light.metadata, dark.metadata),
      light: light.tokens,
      dark: dark.tokens,
    },
    component: { ...component.metadata, ...component.tokens },
  };
}

// Читает локальную эмуляцию Tokens Studio: design/ с наборами и метаданными.
async function loadDesignSource() {
  const designDir = resolve(root, "design");
  if (!existsSync(designDir)) {
    throw new Error(
      "Каталог design/ не найден: создайте design/ с наборами токенов.",
    );
  }
  const metadata = await readJson(
    resolve(designDir, "$metadata.json"),
    "design/$metadata.json",
  );
  validateMetadata(metadata);
  const themes = await readJson(
    resolve(designDir, "$themes.json"),
    "design/$themes.json",
  );
  validateThemes(themes);
  const sets = new Map();
  for (const definition of SET_DEFINITIONS) {
    const content = await readJson(
      resolve(designDir, definition.file),
      `design/${definition.file}`,
    );
    sets.set(definition.id, normalizeSet(content, definition));
  }
  return assembleTree(sets);
}

function findHtmlTokenBlock(html, path) {
  const blocks = [
    ...html.matchAll(/(<script\b([^>]*)>)([\s\S]*?)(<\/script\s*>)/gi),
  ].filter(([, , attributes]) => {
    const entries = new Map(
      Array.from(
        attributes.matchAll(
          /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/g,
        ),
        ([, name, double, single, unquoted]) => [
          name.toLowerCase(),
          double ?? single ?? unquoted,
        ],
      ),
    );
    return (
      entries.get("id") === "design-tokens" &&
      entries.get("type")?.toLowerCase() === "application/json"
    );
  });
  if (blocks.length !== 1) {
    throw new Error(
      `В ${path} ожидается один тег <script type="application/json" id="design-tokens">, найдено: ${blocks.length}.`,
    );
  }
  return blocks[0];
}

async function loadHtmlSource(path = htmlPath) {
  const html = await readFile(path, "utf8");
  const [, , , json] = findHtmlTokenBlock(html, path);
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    throw new Error(
      `Не удалось разобрать JSON из design-tokens в ${path}: ${error.message}`,
    );
  }
  if (!isPlainObject(parsed)) {
    throw new Error(`JSON из design-tokens в ${path} должен быть объектом.`);
  }
  // Поддерживаем собранное дерево { core, semantic: { light, dark } }
  // и объект наборов { core, "semantic/light", "semantic/dark" }.
  const { core, semantic, component } = parsed;
  const light = semantic?.light ?? parsed["semantic/light"];
  const dark = semantic?.dark ?? parsed["semantic/dark"];
  for (const [label, branch] of [
    ["core", core],
    ["semantic.light", light],
    ["semantic.dark", dark],
    ["component", component],
  ]) {
    if (!isPlainObject(branch) || isToken(branch)) {
      throw new Error(`JSON из design-tokens: отсутствует ветка ${label}.`);
    }
  }
  if (Object.hasOwn(parsed, "semantic")) {
    if (
      !isPlainObject(semantic) ||
      isToken(semantic) ||
      !semantic.light ||
      !semantic.dark
    ) {
      throw new Error("JSON из design-tokens: некорректная ветка semantic.");
    }
    return parsed;
  }
  return assembleTree(
    new Map(
      SET_DEFINITIONS.map((definition) => [
        definition.id,
        normalizeSet(parsed[definition.id], definition),
      ]),
    ),
  );
}

async function updateHtmlTokens(tree) {
  const html = await readFile(htmlPath, "utf8");
  const block = findHtmlTokenBlock(html, htmlPath);
  const [, opening, , json] = block;
  try {
    if (isDeepStrictEqual(JSON.parse(json), tree)) return;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  const start = block.index + opening.length;
  const eol = html.includes("\r\n") ? "\r\n" : "\n";
  const payload = JSON.stringify(tree, null, 2)
    .replace(/</g, "\\u003c")
    .replaceAll("\n", eol);
  await writeFile(
    htmlPath,
    `${html.slice(0, start)}${eol}${payload}${eol}  ${html.slice(start + json.length)}`,
    "utf8",
  );
  console.log(`Обновлён блок #design-tokens в ${htmlLabel}`);
}

// Загружает переменные Figma через REST API и адаптер figma-adapter.mjs.
async function fetchFigmaTokens(fileKey, token) {
  if (!fileKey || !token) {
    throw new Error(
      `Не заданы переменные окружения Figma: ${[
        fileKey ? null : "FIGMA_FILE_KEY",
        token ? null : "FIGMA_TOKEN",
      ]
        .filter(Boolean)
        .join(", ")}.`,
    );
  }
  const response = await fetch(
    `https://api.figma.com/v1/files/${encodeURIComponent(fileKey)}/variables/local`,
    {
      headers: { "X-Figma-Token": token },
      signal: AbortSignal.timeout(15_000),
    },
  );
  if (!response.ok) {
    throw new Error(
      `Ошибка Figma REST API: ${response.status} ${response.statusText}.`,
    );
  }
  const data = await response.json();
  return transformFigmaVariablesToDtcg(data);
}

const SOURCE_LABELS = {
  design: "design/",
  html: htmlLabel,
  figma: "figma",
};

const sourceLabel = SOURCE_LABELS[source] ?? source;

async function loadSource() {
  if (source === "design") return loadDesignSource();
  if (source === "html") return loadHtmlSource();
  if (source === "figma") {
    return fetchFigmaTokens(
      process.env.FIGMA_FILE_KEY ?? "",
      process.env.FIGMA_TOKEN ?? "",
    );
  }
  throw new Error(
    `Неизвестный источник DESIGN_SOURCE: «${source}». Доступны: design, html, figma.`,
  );
}

// Проверяем ссылки вида {core.color.white} внутри значений токенов.
function validateReferences(tree) {
  const problems = [];
  const walk = (node, path) => {
    if (!isPlainObject(node)) return;
    if (typeof node.$value === "string") {
      for (const reference of node.$value.match(/\{[^}]+\}/g) ?? []) {
        const target = reference.slice(1, -1).trim();
        resolveReference(tree, target, path, [], problems);
      }
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith("$")) continue;
      walk(child, [...path, key]);
    }
  };
  walk(tree, []);
  if (problems.length > 0) {
    const details = problems.map((problem) => `  ${problem}`).join("\n");
    throw new Error(`Битые ссылки в токенах:\n${details}`);
  }
}

function resolveReference(tree, target, originPath, stack, problems) {
  const segments = target.split(".");
  const key = segments.join(".");
  const tokenPath = originPath.join(".");
  if (stack.includes(key)) {
    problems.push(
      `Циклическая ссылка {${target}} в токене ${tokenPath}: цепочка ${[...stack, key].join(" → ")}`,
    );
    return;
  }
  let node = tree;
  for (const segment of segments) {
    if (!isPlainObject(node) || !Object.hasOwn(node, segment)) {
      problems.push(
        `Битая ссылка {${target}} в токене ${tokenPath}: путь не найден в дереве`,
      );
      return;
    }
    node = node[segment];
  }
  if (!isToken(node)) {
    problems.push(
      `Битая ссылка {${target}} в токене ${tokenPath}: путь ведёт не к токену`,
    );
    return;
  }
  if (typeof node.$value !== "string") return;
  for (const reference of node.$value.match(/\{[^}]+\}/g) ?? []) {
    const next = reference.slice(1, -1).trim();
    resolveReference(tree, next, segments, [...stack, key], problems);
  }
}

function collectDifferences(disk, tree, label = sourceLabel) {
  const differences = [];
  function compare(previous, next, path) {
    if (isDeepStrictEqual(previous, next)) return;
    if (isPlainObject(previous) && isPlainObject(next)) {
      for (const key of new Set([
        ...Object.keys(previous),
        ...Object.keys(next),
      ])) {
        compare(
          Object.hasOwn(previous, key) ? previous[key] : undefined,
          Object.hasOwn(next, key) ? next[key] : undefined,
          path ? `${path}.${key}` : key,
        );
      }
      return;
    }
    differences.push(
      `${path || targetLabel}: tokens.json: ${formatValue(previous)}, ${label}: ${formatValue(next)}`,
    );
  }
  compare(disk, tree, "");
  return differences;
}

function reportDifferences(differences) {
  if (differences.length === 0) {
    console.log(`tokens.json актуален (источник: ${sourceLabel})`);
    return;
  }
  console.error(
    `Расхождения между ${sourceLabel} и src/shared/config/tokens.json:`,
  );
  for (const difference of differences.slice(0, maxReportedDifferences)) {
    console.error(`  ${difference}`);
  }
  if (differences.length > maxReportedDifferences) {
    const rest = differences.length - maxReportedDifferences;
    console.error(`  … и ещё ${rest} расхождений.`);
  }
  console.error(
    `Проверьте источник ${sourceLabel}, затем синхронизируйте артефакты.`,
  );
  process.exitCode = 1;
}

async function readTarget() {
  if (!existsSync(targetPath)) return null;
  return readJson(targetPath, targetLabel);
}

async function main() {
  if (updateHtml && (check || source !== "design")) {
    throw new Error(
      "--update-html допускается только для источника design без --check.",
    );
  }
  const tree = await loadSource();
  validateReferences(tree);
  if (updateHtml) {
    await updateHtmlTokens(tree);
    return;
  }
  const disk = await readTarget();
  if (check) {
    if (disk === null) {
      console.error(
        `Файл не найден: ${targetLabel}. Выполните npm run tokens:sync.`,
      );
      process.exitCode = 1;
      return;
    }
    reportDifferences(collectDifferences(disk, tree));
    return;
  }
  if (isDeepStrictEqual(disk, tree)) {
    console.log(
      `tokens.json актуален (источник: ${sourceLabel}), изменения не требуются.`,
    );
    return;
  }
  await writeFile(targetPath, `${JSON.stringify(tree, null, 2)}\n`, "utf8");
  console.log(`Создан ${targetLabel} из ${sourceLabel}`);
}

const isEntryPoint =
  process.argv[1] !== undefined &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isEntryPoint) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Ошибка синхронизации токенов: ${message}`);
    process.exitCode = 1;
  });
}

export {
  loadDesignSource,
  loadHtmlSource,
  fetchFigmaTokens,
  validateMetadata,
  validateThemes,
  validateReferences,
  collectDifferences,
  normalizeSet,
  assembleTree,
};
