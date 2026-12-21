import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a?: number;
}

interface FigmaApiFixture {
  status?: number;
  error?: boolean;
  meta?: {
    variables?: Record<string, unknown>;
    variableCollections?: Record<string, unknown>;
  };
}

interface AdapterModule {
  rgbaToCssColor: (color: RgbaColor) => string;
  transformFigmaVariablesToDtcg: (
    apiResponse: unknown,
  ) => Record<string, unknown>;
}

const TEST_DIR = resolve(fileURLToPath(import.meta.url), "..");
const REPO_ROOT = resolve(TEST_DIR, "..", "..", "..", "..");
const FIXTURE_PATH = resolve(
  REPO_ROOT,
  "scripts",
  "tokens",
  "fixtures",
  "figma-variables.sample.json",
);
const ADAPTER_PATH = resolve(
  REPO_ROOT,
  "scripts",
  "tokens",
  "figma-adapter.mjs",
);

if (!existsSync(ADAPTER_PATH)) {
  throw new Error(
    "scripts/tokens/figma-adapter.mjs не найден — адаптер должен существовать",
  );
}

const adapterUrl = pathToFileURL(ADAPTER_PATH).href;
const adapter = (await import(adapterUrl)) as unknown as AdapterModule;

function readFixture(): FigmaApiFixture {
  const raw = readFileSync(FIXTURE_PATH, "utf-8");
  return JSON.parse(raw) as FigmaApiFixture;
}

function asTree(node: unknown): Record<string, unknown> {
  return node as Record<string, unknown>;
}

describe("rgbaToCssColor", () => {
  it("возвращает #rrggbb для непрозрачных цветов", () => {
    expect(adapter.rgbaToCssColor({ r: 1, g: 1, b: 1, a: 1 })).toBe("#ffffff");
    expect(adapter.rgbaToCssColor({ r: 0, g: 0, b: 0 })).toBe("#000000");
    expect(
      adapter.rgbaToCssColor({
        r: 0.4078431372,
        g: 0.0549019607,
        b: 0.6352941176,
        a: 1,
      }),
    ).toBe("#680ea2");
  });

  it("возвращает rgba() для полупрозрачных цветов", () => {
    expect(adapter.rgbaToCssColor({ r: 0, g: 0, b: 0, a: 0.5 })).toBe(
      "rgba(0, 0, 0, 0.5)",
    );
    expect(adapter.rgbaToCssColor({ r: 1, g: 1, b: 1, a: 0 })).toBe(
      "rgba(255, 255, 255, 0)",
    );
  });

  it("клэмпит граничные значения", () => {
    expect(adapter.rgbaToCssColor({ r: 2, g: -1, b: 0.5, a: 1 })).toBe(
      "#ff0080",
    );
    expect(adapter.rgbaToCssColor({ r: 0.5, g: 0.5, b: 0.5, a: 1.5 })).toBe(
      "#808080",
    );
  });
});

describe("transformFigmaVariablesToDtcg", () => {
  it("строит дерево core / semantic / component из фикстуры", () => {
    const tree = adapter.transformFigmaVariablesToDtcg(readFixture());

    const core = asTree(tree.core);
    const coreColor = asTree(core.color);
    const coreWhite = asTree(coreColor.white);
    expect(coreWhite.$value).toBe("#ffffff");

    const coreRadius = asTree(core.radius);
    const coreRadiusAuth = asTree(coreRadius.auth);
    expect(coreRadiusAuth.$type).toBe("dimension");
    expect(coreRadiusAuth.$value).toBe("6px");

    const coreFont = asTree(core.font);
    const coreFontSans = asTree(coreFont.sans);
    expect(coreFontSans.$type).toBe("fontFamily");
    expect(coreFontSans.$value).toBe("Inter, sans-serif");
  });

  it("семантическая коллекция содержит $type color и моды Light/Dark", () => {
    const tree = adapter.transformFigmaVariablesToDtcg(readFixture());
    const semantic = asTree(tree.semantic);
    expect(semantic.$type).toBe("color");

    const light = asTree(semantic.light);
    const lightFg = asTree(light.fg);
    expect(lightFg.$value).toBe("{core.color.neutral.950}");

    const dark = asTree(semantic.dark);
    const darkFg = asTree(dark.fg);
    expect(darkFg.$value).toBe("{core.color.white}");
    const darkAppBg = asTree(dark.appBg);
    expect(darkAppBg.$value).toBe("{core.color.neutral.950}");
  });

  it("сохраняет $description у семантической переменной", () => {
    const tree = adapter.transformFigmaVariablesToDtcg(readFixture());
    const semantic = asTree(tree.semantic);
    const light = asTree(semantic.light);
    const accentHover = asTree(light.accentHover);
    expect(accentHover.$value).toBe("{core.color.purple.500}");
    expect(typeof accentHover.$description).toBe("string");
    expect((accentHover.$description as string).length).toBeGreaterThan(0);
  });

  it("резолвит VARIABLE_ALIAS и полупрозрачный цвет в component", () => {
    const tree = adapter.transformFigmaVariablesToDtcg(readFixture());
    const component = asTree(tree.component);
    const authControl = asTree(component.authControl);
    const border = asTree(authControl.border);
    expect(border.$type).toBe("color");
    expect(border.$value).toBe("{core.color.neutral.50}");
    const radius = asTree(authControl.radius);
    expect(radius.$type).toBe("dimension");
    expect(radius.$value).toBe("{core.radius.auth}");

    const sheet = asTree(component.sheet);
    const overlay = asTree(sheet.overlay);
    expect(overlay.$value).toBe("rgba(0, 0, 0, 0.5)");
  });

  it("сохраняет мод semantic-алиаса и использует Light по умолчанию вне semantic", () => {
    const fixture = readFixture();
    const variables = fixture.meta?.variables ?? {};
    variables["var:semanticAlias"] = {
      id: "var:semanticAlias",
      name: "surface",
      resolvedType: "COLOR",
      variableCollectionId: "coll:semantic",
      valuesByMode: {
        "mode:light": { type: "VARIABLE_ALIAS", id: "var:fg" },
        "mode:dark": { type: "VARIABLE_ALIAS", id: "var:fg" },
      },
    };
    variables["var:componentSemanticAlias"] = {
      id: "var:componentSemanticAlias",
      name: "card/fg",
      resolvedType: "COLOR",
      variableCollectionId: "coll:component",
      valuesByMode: {
        "mode:component-default": { type: "VARIABLE_ALIAS", id: "var:fg" },
      },
    };

    const tree = adapter.transformFigmaVariablesToDtcg(fixture);
    const semantic = asTree(tree.semantic);
    expect(asTree(asTree(semantic.light).surface).$value).toBe(
      "{semantic.light.fg}",
    );
    expect(asTree(asTree(semantic.dark).surface).$value).toBe(
      "{semantic.dark.fg}",
    );
    expect(asTree(asTree(asTree(tree.component).card).fg).$value).toBe(
      "{semantic.light.fg}",
    );
  });

  it("сохраняет булев тип и отклоняет коллизию токена с группой", () => {
    const fixture = readFixture();
    const variables = fixture.meta?.variables ?? {};
    variables["var:enabled"] = {
      id: "var:enabled",
      name: "feature/enabled",
      resolvedType: "BOOLEAN",
      variableCollectionId: "coll:core",
      valuesByMode: { "mode:core-default": true },
    };
    variables["var:collision"] = {
      id: "var:collision",
      name: "color/white/nested",
      resolvedType: "COLOR",
      variableCollectionId: "coll:core",
      valuesByMode: {
        "mode:core-default": { r: 0, g: 0, b: 0, a: 1 },
      },
    };

    expect(() => adapter.transformFigmaVariablesToDtcg(fixture)).toThrow(
      /конфликтует/,
    );
    delete variables["var:collision"];
    const tree = adapter.transformFigmaVariablesToDtcg(fixture);
    expect(asTree(asTree(asTree(tree.core).feature).enabled).$type).toBe(
      "boolean",
    );
  });

  it("отклоняет алиас на неподдерживаемую коллекцию", () => {
    const fixture = readFixture();
    const collections = fixture.meta?.variableCollections ?? {};
    collections["coll:other"] = {
      id: "coll:other",
      name: "Other",
      defaultModeId: "mode:other",
      modes: [{ modeId: "mode:other", name: "Default" }],
    };
    const variables = fixture.meta?.variables ?? {};
    variables["var:other"] = {
      id: "var:other",
      name: "other/color",
      resolvedType: "COLOR",
      variableCollectionId: "coll:other",
      valuesByMode: {
        "mode:other": { r: 0, g: 0, b: 0, a: 1 },
      },
    };
    variables["var:unsupportedAlias"] = {
      id: "var:unsupportedAlias",
      name: "unsupported",
      resolvedType: "COLOR",
      variableCollectionId: "coll:component",
      valuesByMode: {
        "mode:component-default": {
          type: "VARIABLE_ALIAS",
          id: "var:other",
        },
      },
    };

    expect(() => adapter.transformFigmaVariablesToDtcg(fixture)).toThrow(
      /неподдерживаемую коллекцию/,
    );
  });

  it("бросает ошибку при неизвестном id в VARIABLE_ALIAS", () => {
    const fixture = readFixture();
    const meta = fixture.meta;
    expect(meta).toBeDefined();
    const variables = meta?.variables ?? {};
    variables["var:broken"] = {
      id: "var:broken",
      name: "brokenRef",
      resolvedType: "COLOR",
      variableCollectionId: "coll:semantic",
      valuesByMode: {
        "mode:light": { type: "VARIABLE_ALIAS", id: "var:missing" },
        "mode:dark": { type: "VARIABLE_ALIAS", id: "var:missing" },
      },
    };
    expect(() => adapter.transformFigmaVariablesToDtcg(fixture)).toThrow(
      /var:missing/,
    );
  });

  it("бросает ошибку при отсутствии meta", () => {
    expect(() =>
      adapter.transformFigmaVariablesToDtcg({ status: 200 }),
    ).toThrow(/meta/);
  });

  it("бросает ошибку при отсутствии мода Dark в semantic", () => {
    const fixture = readFixture();
    const meta = fixture.meta;
    expect(meta).toBeDefined();
    const collections = meta?.variableCollections ?? {};
    collections["coll:semantic"] = {
      id: "coll:semantic",
      name: "Semantic",
      defaultModeId: "mode:light",
      modes: [{ modeId: "mode:light", name: "Light" }],
    };
    expect(() => adapter.transformFigmaVariablesToDtcg(fixture)).toThrow(
      /Dark/,
    );
  });

  it("бросает ошибку при флаге error: true", () => {
    expect(() =>
      adapter.transformFigmaVariablesToDtcg({ error: true, meta: {} }),
    ).toThrow(/error/);
  });
});
