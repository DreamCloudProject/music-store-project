import { beforeEach, describe, expect, it, vi } from "vitest";

const system = { isDark: false };

function stubMatchMedia() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query.includes("dark") ? system.isDark : false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

/** Модуль держит manualLock в замыкании, поэтому каждый тест берёт свежий экземпляр. */
async function loadTheme() {
  stubMatchMedia();
  vi.resetModules();
  return import("../../lib/theme");
}

function resetDocument() {
  const root = document.documentElement;
  root.classList.remove("dark");
  delete root.dataset.theme;
  root.style.removeProperty("color-scheme");
}

describe("lib/theme", () => {
  beforeEach(() => {
    system.isDark = false;
    resetDocument();
  });

  it("без аргумента включает тему по системной схеме", async () => {
    system.isDark = true;
    const theme = await loadTheme();

    theme.applyTheme();

    expect(document.documentElement).toHaveClass("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(theme.getResolvedIsDark()).toBe(true);
  });

  it("без аргумента выключает тёмную тему при светлой системе", async () => {
    const theme = await loadTheme();

    theme.applyTheme();

    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(theme.getResolvedIsDark()).toBe(false);
  });

  it("явный режим переопределяет системную схему", async () => {
    system.isDark = true;
    const theme = await loadTheme();

    theme.applyTheme("light");

    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("toggleTheme переключает режим и возвращает новое значение", async () => {
    const theme = await loadTheme();

    expect(theme.toggleTheme()).toBe("dark");
    expect(document.documentElement).toHaveClass("dark");

    expect(theme.toggleTheme()).toBe("light");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("после ручного выбора системная смена не перетирает тему", async () => {
    const theme = await loadTheme();

    theme.applyTheme("light");
    system.isDark = true;
    theme.syncThemeFromSystem();

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("getSystemIsDark читает текущую системную схему", async () => {
    system.isDark = true;
    const theme = await loadTheme();

    expect(theme.getSystemIsDark()).toBe(true);

    system.isDark = false;
    expect(theme.getSystemIsDark()).toBe(false);
  });
});
