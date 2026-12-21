import { spawnSync } from "node:child_process";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  checkComponentDrift,
  loadComponentManifest,
} from "../tokens/check-component-drift.mjs";
import { renderDesignHealth } from "./render-design-health.mjs";

const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run this command via "npm run design:health".');

function run(script, { env = process.env, capture = false } = {}) {
  const result = spawnSync(process.execPath, [npm, "run", script], {
    env,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
  });
  return {
    script,
    status: result.status === 0 ? "passed" : "failed",
    output: [result.stdout, result.stderr, result.error?.message, result.signal]
      .filter(Boolean)
      .join("\n")
      .trim(),
  };
}

async function collectStories(suite, artifactDir) {
  const rows = [];
  for (const spec of suite.specs) {
    for (const test of spec.tests) {
      const annotation = test.annotations.find(
        ({ type }) => type === "visual-story",
      );
      if (!annotation) continue;
      const story = JSON.parse(annotation.description);
      const result = test.results.at(-1);
      const status =
        test.status === "expected"
          ? "passed"
          : test.status === "unexpected"
            ? (result?.status ?? "failed")
            : test.status;
      const images = {};
      for (const { name, path, contentType } of result?.attachments ?? []) {
        const kind = /-(expected|actual|diff)\.png$/.exec(name)?.[1];
        if (!kind || !path || contentType !== "image/png") continue;
        const filename = `${encodeURIComponent(story.id)}-${kind}.png`;
        try {
          await copyFile(path, join(artifactDir, filename));
          images[kind] = `images/${encodeURIComponent(filename)}`;
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
        }
      }
      rows.push({
        ...story,
        status,
        images,
        errors: (result?.errors ?? []).map(({ message }) => message),
      });
    }
  }
  for (const child of suite.suites ?? []) {
    rows.push(...(await collectStories(child, artifactDir)));
  }
  return rows;
}

const build = run("build-storybook");
const visualErrors = [];
let visualStatus = "skipped";
let rawReport;
if (build.status === "passed") {
  // Отдельный файл на каждый запуск: ошибка Playwright не подхватит старый отчёт.
  const temp = await mkdtemp(join(tmpdir(), "design-health-"));
  try {
    const jsonFile = join(temp, "visual.json");
    const visual = run("visual:test", {
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: jsonFile },
    });
    visualStatus = visual.status;
    try {
      rawReport = JSON.parse(await readFile(jsonFile, "utf8"));
      visualErrors.push(...rawReport.errors.map(({ message }) => message));
    } catch (error) {
      visualErrors.push(`Playwright JSON: ${error.code ?? error.message}`);
    }
    if (visual.output) visualErrors.push(visual.output);
  } finally {
    await rm(temp, { recursive: true });
  }
} else {
  visualErrors.push(
    "Сборка Storybook не удалась. Визуальные проверки не запущены.",
  );
}

const checks = [
  "tokens:sync:check",
  "tokens:sync:html:check",
  "tokens:check",
].map((script) => run(script, { capture: true }));
let componentDrift;
let componentIds = new Map();
try {
  const { components } = await loadComponentManifest();
  componentIds = new Map(components.map(({ file, id }) => [file, id]));
  const { checkedCount, errors, warnings } = await checkComponentDrift();
  componentDrift = {
    script: "design:drift:components",
    status: errors.length ? "failed" : warnings.length ? "warning" : "passed",
    checkedCount,
    errors,
    warnings,
  };
} catch (error) {
  componentDrift = {
    script: "design:drift:components",
    status: "failed",
    checkedCount: 0,
    errors: [error.message],
    warnings: [],
  };
}

const outDir = resolve("storybook-static/design-health");
const artifactDir = join(outDir, "images");
await mkdir(artifactDir, { recursive: true });
const stories = [];
for (const suite of rawReport?.suites ?? []) {
  stories.push(...(await collectStories(suite, artifactDir)));
}
for (const story of stories) {
  story.componentId = componentIds.get(
    story.componentPath?.replace(/^\.\//, ""),
  );
}
if (visualStatus !== "skipped" && stories.length === 0) {
  visualErrors.push("Отчёт не содержит результатов визуальных тестов.");
  visualStatus = "failed";
}

const report = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  platform: process.platform,
  checks,
  componentDrift,
  visual: { status: visualStatus, errors: visualErrors, stories },
};
await writeFile(
  join(outDir, "design-health.json"),
  JSON.stringify(report, null, 2),
);
await writeFile(join(outDir, "index.html"), renderDesignHealth(report));
console.log("Design Health: storybook-static/design-health/index.html");

if (
  visualStatus !== "passed" ||
  checks.some(({ status }) => status !== "passed") ||
  componentDrift.status === "failed"
) {
  process.exitCode = 1;
}
