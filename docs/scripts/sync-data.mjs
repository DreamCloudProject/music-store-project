import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { format } from "prettier";

const root = resolve(import.meta.dirname, "../..");
const outputPath = resolve(root, "docs/generated/design-data.ts");
const check = process.argv.includes("--check");

const componentMetadata = {
  badge: ["Данные", "Компактная метка для статуса и категории."],
  button: ["Формы", "Основной элемент запуска действия."],
  carousel: ["Данные", "Прокручиваемая коллекция элементов."],
  collapsible: ["Навигация", "Сворачиваемый контент с доступным триггером."],
  container: [
    "Раскладка",
    "Ограничивает ширину и центрирует содержимое страницы.",
  ],
  "dropdown-menu": ["Навигация", "Меню действий и вариантов выбора."],
  "filter-select": [
    "Формы",
    "Фильтрация с одиночным или множественным выбором.",
  ],
  grid: [
    "Раскладка",
    "Двумерная сетка с фиксированным числом колонок или автораскладкой.",
  ],
  input: ["Формы", "Базовое текстовое поле формы."],
  "input-group": ["Формы", "Группа связанных полей и контролов."],
  "input-otp": ["Формы", "Ввод кода подтверждения по символам."],
  "scroll-area": [
    "Навигация",
    "Прокручиваемая область с кастомным скроллбаром.",
  ],
  "search-field": ["Формы", "Поле поиска с очисткой и состоянием загрузки."],
  sheet: ["Оверлеи", "Боковая панель поверх текущего контекста."],
  skeleton: ["Состояния", "Заглушка для ещё не загруженного содержимого."],
  slider: ["Формы", "Выбор числового значения в диапазоне."],
  stack: ["Раскладка", "Одномерный поток элементов с единым шагом."],
  "stale-refetch-text": [
    "Состояния",
    "Индикатор устаревших данных во время обновления.",
  ],
  table: ["Данные", "Семантическая таблица для структурированных данных."],
};

const displayNames = {
  "input-otp": "InputOTP",
  "stale-refetch-text": "StaleRefetchText",
};

const kebab = (value) =>
  value.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

const pascal = (value) =>
  value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

const leafEntries = (value, path = []) => {
  if (!value || typeof value !== "object" || "$value" in value) {
    return [{ path, value: value?.$value ?? value }];
  }
  return Object.entries(value)
    .filter(([key]) => !key.startsWith("$"))
    .flatMap(([key, child]) => leafEntries(child, [...path, key]));
};

const resolveTokenValue = (value, tokens) => {
  if (typeof value !== "string") return value;
  return value.replace(/\{([^}]+)\}/g, (_, reference) => {
    const target = reference
      .split(".")
      .reduce((current, key) => current?.[key], tokens);
    return target?.$value ?? reference;
  });
};

const tokens = JSON.parse(
  await readFile(resolve(root, "src/shared/config/tokens.json"), "utf8"),
);
const uiFiles = (await readdir(resolve(root, "src/shared/ui")))
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => file.replace(/\.tsx$/, ""))
  .sort();

const missingMetadata = uiFiles.filter((file) => !componentMetadata[file]);
if (missingMetadata.length > 0) {
  throw new Error(
    `Нет метаданных для UI-примитивов: ${missingMetadata.join(", ")}`,
  );
}

const components = uiFiles.map((file) => {
  const [category, description] = componentMetadata[file];
  const name = displayNames[file] ?? pascal(file);
  return {
    name,
    description,
    category,
    source: `src/shared/ui/${file}.tsx`,
    storyId: `shared-ui-${name.toLowerCase()}`,
  };
});

const coreColors = leafEntries(tokens.core.color)
  .filter(({ value }) => typeof value === "string")
  .map(({ path, value }) => ({
    name: path.at(-1),
    variable: `--core-color-${path.join("-")}`,
    value,
  }));

const semanticColors = leafEntries(tokens.semantic.light).map(
  ({ path, value }) => ({
    name: path.at(-1),
    variable: `--${kebab(path.at(-1))}`,
    value: resolveTokenValue(value, tokens),
    darkValue: resolveTokenValue(
      tokens.semantic.dark[path.at(-1)].$value,
      tokens,
    ),
  }),
);

const output = await format(
  `export type ComponentEntry = {
  name: string;
  description: string;
  category: "Формы" | "Навигация" | "Состояния" | "Оверлеи" | "Данные" | "Раскладка";
  source: string;
  storyId: string;
};

export type TokenSwatch = {
  name: string;
  variable: string;
  value: string;
  darkValue?: string;
};

export const components: ComponentEntry[] = ${JSON.stringify(components, null, 2)};

export const coreColorSwatches: TokenSwatch[] = ${JSON.stringify(coreColors, null, 2)};

export const semanticColorSwatches: TokenSwatch[] = ${JSON.stringify(semanticColors, null, 2)};
`,
  { parser: "typescript" },
);

if (check) {
  const current = await readFile(outputPath, "utf8").catch(() => "");
  if (current !== output) {
    console.error(
      "Данные документации устарели. Выполните npm run data:sync в каталоге docs.",
    );
    process.exitCode = 1;
  }
} else {
  await mkdir(resolve(root, "docs/generated"), { recursive: true });
  await writeFile(outputPath, output, "utf8");
  console.log("Создан docs/generated/design-data.ts");
}
