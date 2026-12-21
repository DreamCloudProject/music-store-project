import console from "node:console";
import { readFile } from "node:fs/promises";
import { dirname, posix, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const manifestPath = "design/components-manifest.json";

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const isName = (value) => typeof value === "string" && value.trim() !== "";
const isNameList = (value) =>
  Array.isArray(value) &&
  value.every(isName) &&
  new Set(value).size === value.length;

export async function loadComponentManifest(rootDir = defaultRoot) {
  const manifest = JSON.parse(
    await readFile(resolve(rootDir, manifestPath), "utf8"),
  );
  if (
    !isObject(manifest) ||
    manifest.$schemaVersion !== 1 ||
    !isName(manifest.$description) ||
    !Array.isArray(manifest.components) ||
    manifest.components.length === 0
  ) {
    throw new Error(`${manifestPath}: некорректная схема манифеста.`);
  }

  const ids = new Set();
  const files = new Set();
  for (const [index, component] of manifest.components.entries()) {
    if (
      !isObject(component) ||
      typeof component.id !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(component.id) ||
      ids.has(component.id) ||
      typeof component.file !== "string" ||
      !/^(?:[\w-]+\/)*[\w-]+\.tsx$/.test(component.file) ||
      posix.basename(component.file) !== `${component.id}.tsx` ||
      files.has(component.file) ||
      !isNameList(component.slots) ||
      !isObject(component.variants) ||
      !Object.entries(component.variants).every(
        ([group, keys]) => isName(group) && isNameList(keys),
      ) ||
      (component.htmlComponent !== null && !isName(component.htmlComponent))
    ) {
      throw new Error(
        `${manifestPath}: некорректный компонент с индексом ${index}.`,
      );
    }
    ids.add(component.id);
    files.add(component.file);
  }
  return manifest;
}

const delimiters = new Map([
  ["(", ")"],
  ["{", "}"],
  ["[", "]"],
]);
const isQuoted = (token) => token?.startsWith('"') || token?.startsWith("'");
const unquote = (token) => (isQuoted(token) ? token.slice(1, -1) : token);

function splitTopLevel(tokens, start) {
  const closing = [delimiters.get(tokens[start])];
  const entries = [];
  let entry = start + 1;
  for (let index = entry; index < tokens.length; index++) {
    const token = tokens[index];
    if (delimiters.has(token)) {
      closing.push(delimiters.get(token));
    } else if (token === closing.at(-1)) {
      closing.pop();
      if (closing.length === 0) {
        if (index > entry) entries.push(entry);
        return entries;
      }
    } else if (token === "," && closing.length === 1) {
      entries.push(entry);
      entry = index + 1;
    }
  }
  return [];
}

function objectProperties(tokens, start) {
  if (tokens[start] !== "{") return [];
  return splitTopLevel(tokens, start)
    .filter(
      (index) =>
        tokens[index + 1] === ":" &&
        (isQuoted(tokens[index]) || /^[\w$]+$/.test(tokens[index])),
    )
    .map((index) => [unquote(tokens[index]), index + 2]);
}

export function inspectComponentCode(sourceCode) {
  // Строки и комментарии не участвуют в балансировке скобок CVA.
  const tokens = (
    sourceCode.match(
      /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|[\w$-]+|[^\s]/g,
    ) ?? []
  ).filter((token) => !token.startsWith("//") && !token.startsWith("/*"));
  const slots = new Set();
  const variants = new Map();

  for (const [index, token] of tokens.entries()) {
    const separator = tokens[index + 1];
    const value = tokens[index + 2];
    if (
      (token === "data-slot" && separator === "=") ||
      (unquote(token) === "data-slot" && isQuoted(token) && separator === ":")
    ) {
      if (isQuoted(value)) slots.add(unquote(value));
      else if (
        value === "{" &&
        isQuoted(tokens[index + 3]) &&
        tokens[index + 4] === "}"
      ) {
        slots.add(unquote(tokens[index + 3]));
      }
    }
    if (token !== "cva" || separator !== "(") continue;

    const [, config] = splitTopLevel(tokens, index + 1);
    const property = objectProperties(tokens, config).find(
      ([key]) => key === "variants",
    );
    if (!property) continue;
    for (const [group, groupStart] of objectProperties(tokens, property[1])) {
      if (tokens[groupStart] !== "{") continue;
      const keys = variants.get(group) ?? new Set();
      for (const [key] of objectProperties(tokens, groupStart)) keys.add(key);
      variants.set(group, keys);
    }
  }

  return {
    slots: [...slots].sort(),
    variants: Object.fromEntries(
      [...variants].map(([group, keys]) => [group, [...keys].sort()]),
    ),
  };
}

export function inspectHtmlComponents(htmlContent) {
  const components = new Set();
  const markup =
    /<!--[\s\S]*?-->|<[a-z][\w:-]*\b(?:"[^"]*"|'[^']*'|[^"'<>])*>/gi;
  for (const [tag] of htmlContent.matchAll(markup)) {
    if (tag.startsWith("<!--")) continue;
    const attributes =
      /\s+data-component\s*=\s*(?:"([^"]*)"|'([^']*)')|"[^"]*"|'[^']*'/gi;
    for (const [, doubleQuoted, singleQuoted] of tag.matchAll(attributes)) {
      const value = doubleQuoted ?? singleQuoted;
      if (value !== undefined) components.add(value);
    }
  }
  return components;
}

async function readOptionalFile(path) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return null;
  }
}

export async function checkComponentDrift({
  rootDir = defaultRoot,
  htmlRelativePath = "public/musiclab.html",
} = {}) {
  const { components } = await loadComponentManifest(rootDir);
  const html = await readOptionalFile(resolve(rootDir, htmlRelativePath));
  const htmlComponents = inspectHtmlComponents(html ?? "");
  const errors = [];
  const warnings = [];

  for (const { id, file, slots, variants, htmlComponent } of components) {
    if (htmlComponent !== null && !htmlComponents.has(htmlComponent)) {
      warnings.push(
        html === null
          ? `${id}: HTML-файл ${htmlRelativePath} отсутствует (data-component="${htmlComponent}").`
          : `${id}: в ${htmlRelativePath} не найден data-component="${htmlComponent}".`,
      );
    }

    const code = await readOptionalFile(resolve(rootDir, file));
    if (code === null) {
      errors.push(`${id}: файл ${file} отсутствует.`);
      continue;
    }

    const actual = inspectComponentCode(code);
    for (const slot of slots) {
      if (!actual.slots.includes(slot))
        errors.push(`${id}: отсутствует data-slot="${slot}".`);
    }
    for (const slot of actual.slots) {
      if (!slots.includes(slot))
        warnings.push(`${id}: data-slot="${slot}" не описан в манифесте.`);
    }
    for (const [expected, found, diagnostics, message] of [
      [variants, actual.variants, errors, "не найдена в коде"],
      [actual.variants, variants, warnings, "не описана в манифесте"],
    ]) {
      for (const [group, keys] of Object.entries(expected)) {
        if (!Object.hasOwn(found, group)) {
          diagnostics.push(`${id}: группа вариантов «${group}» ${message}.`);
          continue;
        }
        for (const key of keys) {
          if (!found[group].includes(key)) {
            diagnostics.push(
              `${id}: настройка варианта «${group}.${key}» ${message}.`,
            );
          }
        }
      }
    }
  }
  return { checkedCount: components.length, errors, warnings };
}

const isEntryPoint =
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isEntryPoint) {
  try {
    const { checkedCount, errors, warnings } = await checkComponentDrift();
    console.log(
      `Проверено компонентов: ${checkedCount}. Ошибок: ${errors.length}. Предупреждений: ${warnings.length}.`,
    );
    for (const error of errors) console.error(`Ошибка: ${error}`);
    for (const warning of warnings) console.warn(`Предупреждение: ${warning}`);
    if (
      errors.length > 0 ||
      (process.argv.includes("--strict") && warnings.length > 0)
    )
      process.exitCode = 1;
  } catch (error) {
    console.error(`Не удалось проверить компоненты: ${error.message}`);
    process.exitCode = 1;
  }
}
