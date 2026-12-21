import { mergeConfig } from "vitest/config";

import vitestSharedConfig from "./vitest.shared";

export default mergeConfig(vitestSharedConfig, {
  test: {
    setupFiles: ["./src/app/tests/setup.ts"],
    include: ["src/**/*.unit.test.ts", "src/**/*.unit.test.tsx"],
    // Тяжёлые jsdom-рендеры (QueryCachePage целиком, DSM-матрицы) дают 1.5–3 с
    // на тест. Параллельный прогон в several workers упирается в CPU и поднимает
    // время до таймаута, поэтому юнит-проект запускается последовательно.
    pool: "threads",
    maxWorkers: 1,
    testTimeout: 15000,
    hookTimeout: 15000,
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "json-summary", "html"],
      reportsDirectory: "coverage",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/**/*.unit.test.{ts,tsx}",
        "src/**/*.integration.test.{ts,tsx}",
        "src/**/tests/**",
        "src/**/*.stories.{ts,tsx}",
        "src/**/index.ts",
        // Страница /query-cache — временная история прямо в приложении (сырая,
        // скоро переедет в Storybook как story). Вне scope дизайн-системы и
        // целей coverage — см. DESIGN_SYSTEM_ROADMAP.md.
        "src/pages/query-cache/**",
      ],
      // Пол (не цель): откат покрытия должен ронять CI. Цель — 80% (пункт
      // роадмапа) для кода в scope (без src/pages/query-cache — временной
      // истории вне дизайн-системы). Цель достигнута (2026-11-25): 85.07% stm /
      // 82.16% br / 80.16% fn / 86.81% lines — порог поднят до 80 по всем метрикам.
      thresholds: {
        statements: 80,
        branches: 80,
        functions: 80,
        lines: 80,
      },
    },
  },
});
