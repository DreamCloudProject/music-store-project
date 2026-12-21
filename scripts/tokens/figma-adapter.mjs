/**
 * Чистый адаптер Figma Variables REST API → W3C DTCG.
 * Вход: ответ GET /v1/files/:file_key/variables/local
 * Выход: дерево вида { core, semantic: { light, dark }, component }.
 */

export function rgbaToCssColor(color) {
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const r = Math.round(clamp(color.r) * 255);
  const g = Math.round(clamp(color.g) * 255);
  const b = Math.round(clamp(color.b) * 255);
  const alpha = clamp(color.a === undefined ? 1 : color.a);
  if (alpha >= 0.9995) {
    const hex = (n) => n.toString(16).padStart(2, "0");
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  }
  return `rgba(${r}, ${g}, ${b}, ${Number(alpha.toFixed(3))})`;
}

const REQUIRED_COLLECTIONS = ["core", "semantic", "component"];
const DIMENSION_KEYWORDS = [
  "radius",
  "spacing",
  "size",
  "width",
  "height",
  "gap",
  "padding",
];
const FONT_KEYWORDS = ["font", "family"];
const RESERVED_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const isToken = (value) => isObject(value) && "$value" in value;
const normalizeName = (name) => String(name).trim().toLowerCase();
const isDimensionPath = (segments) =>
  segments.some((segment) => DIMENSION_KEYWORDS.includes(segment));

function variableSegments(variable) {
  const segments = String(variable.name)
    .split("/")
    .map((part) => part.trim().replace(/\s+/g, "-"));
  if (
    segments.some(
      (segment) =>
        !segment ||
        segment.startsWith("$") ||
        RESERVED_SEGMENTS.has(segment) ||
        /[.{}]/.test(segment),
    )
  ) {
    throw new Error(
      `Переменная "${variable.name}" содержит недопустимый сегмент пути.`,
    );
  }
  return segments;
}

function assignToken(tree, segments, token, variableName) {
  let node = tree;
  for (const segment of segments.slice(0, -1)) {
    if (Object.hasOwn(node, segment)) {
      if (!isObject(node[segment]) || isToken(node[segment])) {
        throw new Error(
          `Переменная "${variableName}" конфликтует с токеном по пути "${segments.join(".")}".`,
        );
      }
    } else {
      node[segment] = {};
    }
    node = node[segment];
  }
  const leaf = segments.at(-1);
  if (Object.hasOwn(node, leaf)) {
    throw new Error(
      `Переменная "${variableName}" дублирует путь "${segments.join(".")}".`,
    );
  }
  node[leaf] = token;
}

export function transformFigmaVariablesToDtcg(apiResponse) {
  if (!isObject(apiResponse) || apiResponse.error === true) {
    throw new Error(
      "Ответ Figma Variables API содержит ошибку (error: true) либо не является объектом.",
    );
  }
  const { meta } = apiResponse;
  if (!isObject(meta)) {
    throw new Error("В ответе Figma Variables API отсутствует поле meta.");
  }
  if (!isObject(meta.variables)) {
    throw new Error(
      "В meta ответа Figma Variables API отсутствует поле variables.",
    );
  }
  if (!isObject(meta.variableCollections)) {
    throw new Error(
      "В meta ответа Figma Variables API отсутствует поле variableCollections.",
    );
  }

  const collections = {};
  for (const collection of Object.values(meta.variableCollections)) {
    collections[normalizeName(collection.name)] = collection;
  }
  const missing = REQUIRED_COLLECTIONS.filter((name) => !(name in collections));
  if (missing.length > 0) {
    throw new Error(
      `В файле Figma отсутствуют обязательные коллекции переменных: ${missing.join(", ")}.`,
    );
  }

  const semantic = collections.semantic;
  if (!Array.isArray(semantic.modes)) {
    throw new Error("Коллекция semantic не содержит список модов.");
  }
  const modeIds = Object.fromEntries(
    ["light", "dark"].map((mode) => [
      mode,
      semantic.modes.find((candidate) => normalizeName(candidate.name) === mode)
        ?.modeId,
    ]),
  );
  if (modeIds.light === undefined || modeIds.dark === undefined) {
    throw new Error(
      'Коллекция semantic должна содержать моды "Light" и "Dark".',
    );
  }
  const defaultSemanticMode = Object.entries(modeIds).find(
    ([, modeId]) => modeId === semantic.defaultModeId,
  )?.[0];
  if (defaultSemanticMode === undefined) {
    throw new Error(
      'defaultModeId коллекции semantic должен указывать на "Light" или "Dark".',
    );
  }

  const index = new Map();
  for (const variable of Object.values(meta.variables)) {
    const collection = meta.variableCollections[variable.variableCollectionId];
    if (!isObject(collection)) {
      throw new Error(
        `Переменная "${variable.name}" ссылается на неизвестную коллекцию.`,
      );
    }
    index.set(variable.id, {
      canonicalName: normalizeName(collection.name),
      segments: variableSegments(variable),
      variable,
    });
  }

  const resolveAlias = (aliasId, variableName, sourceMode) => {
    const entry = index.get(aliasId);
    if (entry === undefined) {
      throw new Error(
        `Переменная "${variableName}" ссылается на неизвестный VARIABLE_ALIAS id="${aliasId}".`,
      );
    }
    if (!REQUIRED_COLLECTIONS.includes(entry.canonicalName)) {
      throw new Error(
        `Переменная "${variableName}" ссылается на неподдерживаемую коллекцию "${entry.canonicalName}".`,
      );
    }
    const semanticMode =
      entry.canonicalName === "semantic"
        ? (sourceMode ?? defaultSemanticMode)
        : null;
    if (
      semanticMode &&
      entry.variable.valuesByMode[modeIds[semanticMode]] === undefined
    ) {
      throw new Error(
        `Алиас "${variableName}" ведёт на переменную "${entry.variable.name}" без значения для мода ${semanticMode}.`,
      );
    }
    const modePrefix = semanticMode ? `${semanticMode}.` : "";
    return `{${entry.canonicalName}.${modePrefix}${entry.segments.join(".")}}`;
  };

  const trees = {
    core: {},
    semantic: { $type: "color", light: {}, dark: {} },
    component: {},
  };

  for (const variable of Object.values(meta.variables)) {
    const collection = meta.variableCollections[variable.variableCollectionId];
    const canonicalName = normalizeName(collection.name);
    if (!REQUIRED_COLLECTIONS.includes(canonicalName)) continue;
    if (!isObject(variable.valuesByMode)) {
      throw new Error(`У переменной "${variable.name}" нет valuesByMode.`);
    }
    const segments = variableSegments(variable);
    const targets =
      canonicalName === "semantic"
        ? [
            { tree: trees.semantic.light, mode: "light" },
            { tree: trees.semantic.dark, mode: "dark" },
          ]
        : [{ tree: trees[canonicalName], mode: null }];

    for (const { tree, mode } of targets) {
      const modeId = mode ? modeIds[mode] : collection.defaultModeId;
      const raw = variable.valuesByMode[modeId];
      if (raw === undefined) continue;
      const isAlias = isObject(raw) && raw.type === "VARIABLE_ALIAS";
      let tokenType;
      let value;
      if (variable.resolvedType === "COLOR") {
        tokenType = "color";
        value = isAlias
          ? resolveAlias(raw.id, variable.name, mode)
          : rgbaToCssColor(raw);
      } else if (variable.resolvedType === "FLOAT") {
        const aliasEntry = isAlias ? index.get(raw.id) : undefined;
        const dimensionSegments = aliasEntry?.segments ?? segments;
        tokenType = isDimensionPath(dimensionSegments) ? "dimension" : "number";
        value = isAlias
          ? resolveAlias(raw.id, variable.name, mode)
          : isDimensionPath(segments)
            ? `${raw}px`
            : raw;
      } else if (variable.resolvedType === "BOOLEAN") {
        tokenType = "boolean";
        value = raw;
      } else if (variable.resolvedType === "STRING") {
        tokenType = segments.some((segment) => FONT_KEYWORDS.includes(segment))
          ? "fontFamily"
          : "string";
        value = isAlias ? resolveAlias(raw.id, variable.name, mode) : raw;
      } else {
        throw new Error(
          `Переменная "${variable.name}" имеет неподдерживаемый resolvedType "${variable.resolvedType}".`,
        );
      }
      const token = { $type: tokenType, $value: value };
      if (variable.description) token.$description = variable.description;
      assignToken(tree, segments, token, variable.name);
    }
  }

  return trees;
}
