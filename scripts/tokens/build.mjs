import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import console from "node:console";
import StyleDictionary from "style-dictionary";
import { format, resolveConfig } from "prettier";

const root = fileURLToPath(new URL("../../", import.meta.url));
const check = process.argv.includes("--check");
const banner =
  "Создано командой npm run tokens:build. Изменяйте tokens.json, не этот файл.";
const kebab = (value) =>
  value.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);

// Сохраняем имена CSS-переменных, которые уже используются в приложении.
function cssName(path) {
  if (path[0] === "core") return `--${path.map(kebab).join("-")}`;
  if (path[0] === "semantic") return `--${kebab(path[2])}`;
  const [, component, property] = path;
  if (component !== "authControl")
    return `--${kebab(component)}-${kebab(property)}`;
  if (property === "radius") return "--auth-radius";
  return `--auth-${property.startsWith("border") ? "control-" : ""}${kebab(property)}`;
}

StyleDictionary.registerFormat({
  name: "music-store/typescript",
  format: ({ dictionary }) => {
    const layers = { core: {}, semantic: {}, component: {} };
    for (const token of dictionary.allTokens) {
      const [layer, ...rest] = token.path;
      if (!layers[layer]) continue;
      let target = layers[layer];
      for (const key of rest.slice(0, -1)) target = target[key] ??= {};
      target[rest.at(-1)] = token.$value;
    }
    return `/** ${banner} */\n${Object.entries(layers)
      .map(
        ([name, value]) =>
          `export const ${name}Tokens = ${JSON.stringify(value)} as const;`,
      )
      .join(
        "\n\n",
      )}\n\nexport const designTokens = { core: coreTokens, semantic: semanticTokens, component: componentTokens } as const;
export type CoreTokens = typeof coreTokens;
export type SemanticTokens = typeof semanticTokens;
export type ComponentTokens = typeof componentTokens;
export type DesignTokens = typeof designTokens;\n`;
  },
});

StyleDictionary.registerFormat({
  name: "music-store/css",
  format: ({ dictionary }) => {
    const declarations = (tokens) =>
      tokens
        .map((token) => {
          // Ссылки остаются ссылками и в CSS: переопределение core обновляет производные токены.
          const value = token.original.$value.replace(
            /\{([^}]+)\}/g,
            (_, reference) => `var(${cssName(reference.split("."))})`,
          );
          return `${cssName(token.path)}: ${value};`;
        })
        .join("\n");
    const base = dictionary.allTokens.filter(
      (token) => token.path[0] !== "semantic" || token.path[1] === "light",
    );
    const dark = dictionary.allTokens.filter(
      (token) => token.path[0] === "semantic" && token.path[1] === "dark",
    );
    return `/* ${banner} */\n@layer base {\n:root {\n${declarations(base)}\n}\n.dark {\n${declarations(dark)}\n}\n}\n`;
  },
});

const paletteOnly = (token) =>
  token.path[0] === "core" && token.path[1] === "color";
const dictionary = new StyleDictionary({
  source: [resolve(root, "src/shared/config/tokens.json")],
  usesDtcg: true,
  log: { warnings: "error", errors: { brokenReferences: "throw" } },
  platforms: {
    web: {
      transforms: ["name/kebab"],
      files: [
        {
          destination: "src/shared/config/tokens.ts",
          format: "music-store/typescript",
        },
        { destination: "src/app/styles/tokens.css", format: "music-store/css" },
      ],
    },
    ios: {
      // Экспортируем палитру, поэтому web-значения calc()/var() не преобразуем в размеры UIKit.
      transforms: ["attribute/cti", "name/camel", "color/UIColorSwift"],
      files: [
        {
          destination: "src/shared/config/generated/ios/DesignColors.swift",
          format: "ios-swift/class.swift",
          filter: paletteOnly,
          options: { className: "DesignColors", showFileHeader: false },
        },
      ],
    },
    android: {
      transforms: ["attribute/cti", "name/snake", "color/hex8android"],
      files: [
        {
          destination: "src/shared/config/generated/android/colors.xml",
          format: "android/colors",
          filter: paletteOnly,
          options: { showFileHeader: false },
        },
      ],
    },
  },
});

let stale = false;
for (const platform of ["web", "ios", "android"]) {
  for (const { destination, output } of await dictionary.formatPlatform(
    platform,
  )) {
    const path = resolve(root, destination);
    const content =
      platform === "web"
        ? await format(output, {
            ...(await resolveConfig(path)),
            filepath: path,
          })
        : output.replace(/\r\n/g, "\n");
    if (check) {
      let current;
      try {
        current = await readFile(path, "utf8");
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      if (current?.replace(/\r\n/g, "\n") !== content) {
        console.error(
          `Неактуальный файл: ${destination}. Выполните npm run tokens:build.`,
        );
        stale = true;
      }
    } else {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, content, "utf8");
      console.log(`Создан ${destination}`);
    }
  }
}
if (stale) process.exitCode = 1;
