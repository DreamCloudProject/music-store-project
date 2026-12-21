import { describe, expect, it } from "vitest";

import { componentTokens, designTokens, semanticTokens } from "../../config";
import source from "../../config/tokens.json";

type TokenTree = { [key: string]: TokenTree | string };

function resolveTokens(node: TokenTree, seen: string[] = []): unknown {
  if (typeof node.$value === "string") {
    return node.$value.replace(/\{([^}]+)\}/g, (_, path: string) => {
      if (seen.includes(path)) throw new Error(`Циклическая ссылка: ${path}`);
      let target: TokenTree | string = source;
      for (const key of path.split(".")) {
        if (typeof target === "string" || !(key in target)) {
          throw new Error(`Неизвестный токен: ${path}`);
        }
        target = target[key];
      }
      if (typeof target === "string") throw new Error(`Не токен: ${path}`);
      const value = resolveTokens(target, [...seen, path]);
      if (typeof value !== "string")
        throw new Error(`Ссылка на группу: ${path}`);
      return value;
    });
  }
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => !key.startsWith("$"))
      .map(([key, value]) => {
        if (typeof value === "string") throw new Error(`Нет $value: ${key}`);
        return [key, resolveTokens(value, seen)];
      }),
  );
}

describe("Сгенерированные design tokens", () => {
  it("разрешает каждую JSON-ссылку и совпадает с публичным TypeScript API", () => {
    expect(resolveTokens(source)).toEqual(designTokens);
    expect(JSON.stringify(designTokens)).not.toMatch(/\{[\w.-]+\}/);
  });

  it("сохраняет одинаковые семантические роли обеих тем", () => {
    expect(Object.keys(semanticTokens.dark).sort()).toEqual(
      Object.keys(semanticTokens.light).sort(),
    );
  });

  it("сохраняет существующую геометрию компонентов", () => {
    expect(componentTokens.authControl).toMatchObject({
      radius: "6px",
      fontSize: "1.125rem",
      lineHeight: "1.33",
      paddingY: "14px",
    });
    expect(componentTokens.slider).toEqual({
      crossSize: "36px",
      trackThickness: "2px",
    });
    expect(componentTokens.scrollbar.radius).toBe("10px");
  });

  it("отклоняет неизвестные и циклические ссылки в источнике", () => {
    expect(() => resolveTokens({ $value: "{missing.token}" })).toThrow(
      "Неизвестный токен",
    );
    expect(() =>
      resolveTokens({ $value: "{core.color.white}" }, ["core.color.white"]),
    ).toThrow("Циклическая ссылка");
  });
});
