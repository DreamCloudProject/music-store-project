import { describe, expect, it } from "vitest";

import { cn, normalizeString } from "../../lib/utils";

describe("cn", () => {
  it("объединяет классы и разрешает конфликты tailwind-merge", () => {
    const hidden = false;
    expect(cn("px-2 py-1", "px-4", undefined, hidden && "hidden")).toBe(
      "py-1 px-4",
    );
  });
});

describe("normalizeString", () => {
  it("обрезает повторы с краёв и добавляет недостающие префикс/суффикс", () => {
    expect(normalizeString("/", "/", "  ///music/tracks///  ", "/", "/")).toBe(
      "/music/tracks/",
    );
  });

  it("не дублирует префикс/суффикс, если они уже присутствуют", () => {
    expect(normalizeString("/", "", "/api/v1/", "", "/")).toBe("/api/v1/");
  });

  it("корректно работает при пустых параметрах обрезки и дополнения", () => {
    expect(normalizeString("", "", "  hello  ", "", "")).toBe("hello");
    expect(normalizeString("", "/", "///", "/", "")).toBe("");
  });
});
