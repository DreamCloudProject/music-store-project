const statusLabels = {
  passed: "Пройдено",
  failed: "Ошибка",
  warning: "Предупреждения",
  flaky: "Нестабильно",
  skipped: "Не запущено",
  timedOut: "Тайм-аут",
  interrupted: "Прервано",
};

function escape(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const status = (value) =>
  `<span class="status ${escape(value)}">${escape(statusLabels[value] ?? value)}</span>`;
const messages = (items) =>
  items.length
    ? `<ul>${items.map((item) => `<li>${escape(item)}</li>`).join("")}</ul>`
    : "";

function comparison({ expected, actual, diff }) {
  const link = (url, label) =>
    `<a href="${escape(url)}" target="_blank" rel="noopener">${label}</a>`;
  const links = [
    expected && link(expected, "Было"),
    actual && link(actual, "Стало"),
    diff && link(diff, "Разница"),
  ]
    .filter(Boolean)
    .join(" · ");
  if (!links) return "";
  const slider =
    expected && actual
      ? `
    <div class="comparison" data-comparison>
      <img src="${escape(actual)}" alt="Текущий снимок" loading="lazy">
      <img src="${escape(expected)}" alt="Эталон" loading="lazy" class="baseline">
    </div>
    <label class="slider">Доля эталона <input type="range" min="0" max="100" value="50" data-wipe></label>`
      : "";
  return `<p>${links}</p>${slider}`;
}

export function renderDesignHealth({
  generatedAt,
  platform,
  checks,
  componentDrift,
  visual,
}) {
  const groupByTitle = Map.groupBy(visual.stories, ({ title }) => title);
  const diagnostics = [...componentDrift.errors, ...componentDrift.warnings];
  const groups = [...groupByTitle].map(([title, stories]) => {
    const ids = new Set(
      stories.map(({ componentId }) => componentId).filter(Boolean),
    );
    const issues = diagnostics.filter((text) => ids.has(text.split(":", 1)[0]));
    const passed = stories.filter((story) => story.status === "passed").length;
    return `<section class="component">
      <h3>${escape(title)} <small>${passed}/${stories.length}</small></h3>
      ${
        ids.size === 0
          ? "<p>Нет сопоставления с манифестом компонентов.</p>"
          : issues.length
            ? messages(issues)
            : "<p>Нет замечаний по компоненту.</p>"
      }
      ${stories
        .map(
          (story) => `
        <details${story.status !== "passed" ? " open" : ""}>
          <summary>${escape(story.name)} ${status(story.status)}</summary>
          <a href="../?path=/story/${encodeURIComponent(story.id)}" target="_blank" rel="noopener">Открыть историю в Storybook</a>
          ${comparison(story.images)}
          ${story.errors.map((error) => `<pre>${escape(error)}</pre>`).join("")}
        </details>`,
        )
        .join("")}
    </section>`;
  });
  const visualPassed = visual.stories.filter(
    (story) => story.status === "passed",
  ).length;
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Design Health | VRT и дрейф</title>
  <style>
    :root { color-scheme: light dark; font: 100%/1.5 system-ui, sans-serif; }
    body { margin: 0; background: Canvas; color: CanvasText; }
    main { max-width: 72rem; margin: auto; padding: clamp(1rem, 4vw, 3rem); }
    h1 { font-size: clamp(2rem, 5vw, 3.5rem); line-height: 1.1; margin: .5rem 0; }
    h2 { border-top: 1px solid GrayText; padding-top: 1rem; }
    small, .meta { color: GrayText; }
    nav { margin-bottom: 2rem; } nav a { margin-right: 1rem; }
    .status { display: inline-block; border: 1px solid; border-radius: 1rem; padding: 0 .55rem; font-size: .85rem; }
    .passed { color: light-dark(#146638, #81e5a7); }
    .failed, .timedOut, .interrupted { color: light-dark(#a12d39, #ff9ba7); }
    .warning, .flaky { color: light-dark(#845100, #ffd28c); }
    details { border-top: 1px solid color-mix(in srgb, GrayText 35%, transparent); padding: .6rem 0; }
    summary { cursor: pointer; overflow-wrap: anywhere; }
    summary .status { margin-left: .5rem; }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; }
    .component { margin: 1rem 0; padding: 0 1rem .5rem; border: 1px solid GrayText; border-radius: .5rem; }
    .comparison { display: grid; width: fit-content; max-width: 100%; }
    .comparison img { grid-area: 1 / 1; max-width: 100%; height: auto; }
    .baseline { clip-path: inset(0 calc(100% - var(--wipe, 50%)) 0 0); }
    .slider { display: flex; align-items: center; flex-wrap: wrap; gap: .75rem; margin: .75rem 0; }
  </style>
</head>
<body>
<main>
  <header>
    <p class="meta">Дизайн-система · Storybook / Playwright / Tokens Studio</p>
    <h1>Design Health</h1>
    <p>Визуальные регрессии и дрейф между дизайн-источниками и кодом.</p>
    <p class="meta"><time datetime="${escape(generatedAt)}">${escape(generatedAt)}</time> · ${escape(platform)} · ${visualPassed}/${visual.stories.length} историй прошли</p>
    <nav aria-label="Разделы отчёта"><a href="#visual">Визуальные проверки</a><a href="#drift">Дрейф</a><a href="design-health.json">JSON</a></nav>
  </header>
  <section id="visual">
    <h2>Визуальные проверки ${status(visual.status)}</h2>
    ${messages(visual.errors)}
    ${groups.join("") || "<p>Нет результатов по историям.</p>"}
  </section>
  <section id="drift">
    <h2>Дрейф токенов и компонентов</h2>
    ${checks
      .map(
        (check) => `<details${check.status !== "passed" ? " open" : ""}>
      <summary><code>${escape(check.script)}</code> ${status(check.status)}</summary>
      <pre>${escape(check.output || "Проверка не сообщила о расхождениях.")}</pre>
    </details>`,
      )
      .join("")}
    <details${componentDrift.status !== "passed" ? " open" : ""}>
      <summary><code>${escape(componentDrift.script)}</code> ${status(componentDrift.status)}</summary>
      <p>Проверено компонентов: ${componentDrift.checkedCount}. Ошибок: ${componentDrift.errors.length}. Предупреждений: ${componentDrift.warnings.length}.</p>
      ${messages(diagnostics)}
    </details>
  </section>
</main>
<script>
  for (const input of document.querySelectorAll('[data-wipe]')) {
    const comparison = input.closest('details').querySelector('[data-comparison]');
    input.addEventListener('input', () => comparison.style.setProperty('--wipe', input.value + '%'));
  }
</script>
</body>
</html>`;
}
