# CONTRIBUTING.md

Гайд для контрибьюторов проекта **Music Store** (фронтенд музыкального сервиса).

Прочитай этот документ перед первым PR. Он описывает окружение, архитектуру Feature-Sliced Design (FSD), правила импортов, дизайн-токены, стандарт UI-примитивов, тестирование и git-процесс.

---

## Содержание

1. [Требования к окружению](#1-требования-к-окружению)
2. [Установка зависимостей](#2-установка-зависимостей)
3. [Архитектура Feature-Sliced Design](#3-архитектура-feature-sliced-design)
4. [Правила импортов (главные ловушки)](#4-правила-импортов-главные-ловушки)
5. [Именование файлов](#5-именование-файлов)
6. [Дизайн-токены (Style Dictionary + DTCG)](#6-дизайн-токены-style-dictionary--dtcg)
7. [Создание UI-примитива и генератор Plop](#7-создание-ui-примитива-и-генератор-plop)
8. [Storybook и документация компонентов](#8-storybook-и-документация-компонентов)
9. [Тестирование](#9-тестирование)
10. [Git-процесс](#10-git-процесс)
11. [Проверки перед PR](#11-проверки-перед-pr)
12. [Changesets и релизы](#12-changesets-и-релизы)

---

## 1. Требования к окружению

Требования зафиксированы в `package.json` (`engines`):

- **Node.js**: `24.x`
- **npm**: `>=11`

Рекомендуется использовать менеджер версий (`nvm` / `nvm-windows`) и переключаться на версию из `.nvmrc`.

---

## 2. Установка зависимостей

**Критично: установка выполняется только с флагом `--legacy-peer-deps`.**

```bash
nvm use
npm ci --legacy-peer-deps
```

(для локального обновления lock-файла: `npm install --legacy-peer-deps`).

**Почему это обязательно:** `@xstate/react@3.2.2` формально не объявляет поддержку `react@19`, поэтому без `--legacy-peer-deps` установка падает на проверке peer-зависимостей. Этот флаг также зашит в CI-workflow репозитория (`.github/workflows/ci.yml` и `release.yml`).

Соответствие версий движка (`node`/`npm`) npm проверяет автоматически при запуске скриптов благодаря секции `engines` в `package.json`.

---

## 3. Архитектура Feature-Sliced Design

Проект построен по методологии [Feature-Sliced Design](https://feature-sliced.design/ru/).

Иерархия слоёв (от высокого к низкому, импорты идут только сверху вниз):

```
app → pages → widgets → features → entities (при необходимости) → shared
```

- `src/app` — инициализация приложения: роутер, провайдеры, глобальные стили (`tokens.css` и др.).
- `src/pages` — страницы (композиция виджетов/фич).
- `src/widgets` — крупные самодостаточные блоки интерфейса.
- `src/features` — продуктовые сценарии (например, `auth`).
- `src/shared` — переиспользуемый код, не знающий о бизнес-логике: UI-примитивы, утилиты, конфигурация токенов, API-инфраструктура.

### Проверка структуры

Соблюдение архитектуры проверяется линтером Steiger:

```bash
npm run ci:steiger
```

### Кросс-импорты между слайсами одного слоя

Кросс-импорт между слайсами одного слоя разрешён **только** через явный FSD public API — файл `@x`:

```
src/features/auth/@x/toggle-track-favorite.ts
```

Создание прямых импортов «мимо» public API запрещено.

---

## 4. Правила импортов (главные ловушки)

Импорты контролируются кастомными правилами ESLint (`fsd-imports/*` в `eslint.config.js`). Это самая частая причина падения `npm run ci:lint` у новых контрибьюторов.

### 4.1. Между слайсами/слоями — алиас `@/` и public API

Относительные импорты, выходящие за границу текущего слайса, запрещены (`fsd-imports/no-cross-slice-relative-import`). Для внешних зависимостей используется алиас `@/...` и импорт из `index.ts` слайса.

**Важно:** в `src/shared/ui` намеренно **нет** barrel-файла `index.ts`. Внешние слои импортируют UI-примитивы точечно:

```tsx
import { Button } from "@/shared/ui/button";
```

### 4.2. Внутри слайса — только относительные пути

Внутри одного слайса (а также внутри всего слоя `shared`) алиас `@/shared/...` **запрещён** правилом `fsd-imports/prefer-relative-import-within-slice`. Используй относительные пути.

### 4.3. Префикс относительного импорта обязан указывать в корень слайса

Правило `fsd-imports/relative-import-prefix-must-target-slice-root`: ведущий префикс `../` относительного импорта должен разрешаться ровно в корень текущего слайса (для `app` и `shared` — соответственно в `src/app` и `src/shared`).

Практические следствия:

- из `src/shared/ui/button.tsx` утилиты импортируются как `"../lib/utils"`;
- соседний UI-примитив внутри `src/shared/ui` импортируется через `"../ui/other"`, а **не** `"./other"`;
- из `src/shared/tests/stories/*.stories.tsx` и `src/shared/tests/unit/*.unit.test.tsx` примитивы импортируются как `"../../ui/<kebab-name>"`.

---

## 5. Именование файлов

Проверяется плагином `eslint-plugin-check-file`:

| Что                                                                | Правило                                   | Пример                            |
| ------------------------------------------------------------------ | ----------------------------------------- | --------------------------------- |
| UI-примитивы дизайн-системы                                        | плоско в `src/shared/ui/<kebab-case>.tsx` | `src/shared/ui/filter-select.tsx` |
| UI-компоненты продуктовых слайсов (`pages`, `widgets`, `features`) | `PascalCase.tsx`                          | `FavoriteTrackButton.tsx`         |
| Сегменты `model`, `lib`, `api`, `config`                           | `kebab-case.ts(x)`                        | `auth-api.ts`                     |

Плоское именование примитивов в `src/shared/ui` также отключает правило `react-refresh/only-export-components` для экспорта `*Variants` из CVA.

Все импорты типов обязаны использовать `import type` (включён `verbatimModuleSyntax: true` и правило `@typescript-eslint/consistent-type-imports`):

```tsx
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
```

---

## 6. Дизайн-токены (Style Dictionary + DTCG)

### Источник истины

Единственный источник правды — каталог `design/` в формате DTCG с тремя уровнями:

- `core` — базовая палитра и значения;
- `semantic` — семантические токены для тем `light` и `dark`;
- `component` — токены уровня компонентов.

`src/shared/config/tokens.json` — собираемый артефакт синхронизации `design/ → tokens.json`, а не место для ручных правок.

### Сборка артефактов

```bash
npm run tokens:sync
npm run tokens:build
```

`tokens:sync` обновляет `src/shared/config/tokens.json` из `design/`, а `scripts/tokens/build.mjs` генерирует:

- `src/app/styles/tokens.css` — CSS-переменные (`:root` и `.dark`) со ссылками `var(...)`;
- `src/shared/config/tokens.ts` — типизированные `coreTokens`, `semanticTokens`, `componentTokens`, `designTokens`;
- `src/shared/config/generated/ios/DesignColors.swift` и `src/shared/config/generated/android/colors.xml` — базовая палитра `core.color` (полная native-геометрия пока не входит в контракт).

**Ручное редактирование сгенерированных файлов, включая `src/shared/config/tokens.json`, запрещено.** Правки вносятся только в `design/`, после чего синхронизация и артефакты пересобираются.

### Проверка актуальности

```bash
npm run tokens:check
```

Команда входит в `npm run ci` и в workflow `.github/workflows/design-tokens.yml`.

### Правило контраста светлой темы (WCAG 1.4.3)

Токены `--accent-hover` (`#d9b6ff`) и `--accent-selected` (`#b672ff`) в светлой теме предназначены **только для рамок и фоновых акцентов**. Их нельзя использовать как цвет текста на светлых поверхностях: контраст ниже 4.5:1. Для текста используется `--fg` с дополнительным визуальным индикатором (см. реализацию в `src/shared/ui/filter-select.tsx`).

### Design Sync: design/ → tokens.json (эмуляция Tokens Studio/Figma)

Каталог `design/` — источник истины дизайн-токенов: эмуляция multi-file Tokens Studio for Figma в формате W3C DTCG. Он стоит выше `src/shared/config/tokens.json`, который становится собираемым артефактом синхронизации.

Сеты `design/` соответствуют веткам `src/shared/config/tokens.json`:

| Файл                  | Ветка в `src/shared/config/tokens.json` |
| --------------------- | --------------------------------------- |
| `core.json`           | `core`                                  |
| `semantic/light.json` | `semantic.light`                        |
| `semantic/dark.json`  | `semantic.dark`                         |
| `component.json`      | `component`                             |

Отдельно лежат `$themes.json` (описание тем и modes) и `$metadata.json` (метаданные набора, порядок сетов).

Цикл синхронизации: изменить `design/*.json` → собрать артефакты → проверить:

```bash
npm run tokens:sync         # design/*.json → src/shared/config/tokens.json
npm run tokens:export:html  # design/ → #design-tokens в public/musiclab.html
npm run tokens:build        # Style Dictionary: tokens.css / tokens.ts / native
npm run tokens:check        # проверка сгенерированных артефактов
```

Проверки без записи, включённые в CI:

```bash
npm run tokens:sync:check
npm run tokens:sync:html:check
npm run design:drift:components:strict
```

HTML-макет содержит машиночитаемый JSON и маркеры `data-component`/`data-variant`. Это зеркало `design/`, а не независимый источник: после ручного изменения встроенного JSON значения нужно перенести обратно в `design/`. Адаптер `--source=html` и переменная `DESIGN_HTML_PATH` позволяют читать другой HTML-источник.

Структурный контракт примитивов хранится в `design/components-manifest.json`; `design:drift:components` сообщает о расхождениях `data-slot`, CVA и HTML-маркеров, а `--strict` считает предупреждения ошибками. Каркас браузерной сверки находится в `src/app/tests/e2e/design-drift.spec.ts`; спорный визуальный тест помечен `fixme` до отдельного решения.

Расхождения макет ↔ код разрешаются вручную перед синхронизацией: после проверки `design:drift:components` значения переносятся в `design/*.json`, затем запускаются `tokens:sync` и `tokens:build`.

Подключение реальной Figma:

```bash
DESIGN_SOURCE=figma FIGMA_FILE_KEY=... FIGMA_TOKEN=... npm run tokens:sync
```

REST-запрос и преобразование Variables реализованы в `scripts/tokens/figma-adapter.mjs` и покрыты фикстурой; реальный удалённый файл ещё не проверен. Храните `FIGMA_TOKEN` только в локальных переменных окружения или CI secrets и не сохраняйте его в репозитории.

**Не редактируй `src/shared/config/tokens.json` вручную в обход `design/` и `tokens:sync`** — правки будут перезаписаны следующей синхронизацией.

---

## 7. Создание UI-примитива и генератор Plop

### Чеклист стандарта примитива

Каждый UI-примитив в `src/shared/ui/<kebab-name>.tsx` обязан соответствовать:

- [ ] CVA-варианты: `*Variants` (создано через `cva`) + тип `VariantProps`;
- [ ] поддержка `asChild` через `Slot` из `@radix-ui/react-slot`;
- [ ] `React.forwardRef` + явный `displayName`;
- [ ] атрибут `data-slot="<kebab-name>"` на DOM-узлах (Root/Portal без собственного DOM — слот не требуют);
- [ ] JSDoc-документация пропсов;
- [ ] стилизация строго через дизайн-токены (никаких «сырых» цветов);
- [ ] клавиатурная и экранно-дикторская доступность.

### Автогенерация бойлерплейта

Генератор создаёт три файла из шаблонов `plop-templates/{component,story,test}.hbs`:

```bash
npm run plop -- component <PascalCaseName>
```

(или интерактивно: `npm run generate:component` / `npm run plop`).

Результат для `<PascalCaseName>` = `TextField`:

1. `src/shared/ui/text-field.tsx` — скелет компонента;
2. `src/shared/tests/stories/TextField.stories.tsx` — истории;
3. `src/shared/tests/unit/text-field.unit.test.tsx` — unit-тесты.

Страница «Рекомендации» в Storybook:

```bash
npm run plop -- mdx <PascalCaseName>
```

создаёт `src/shared/tests/stories/<PascalName>.mdx` из шаблона `plop-templates/mdx.hbs`.

### После генерации — вручную

1. Адаптируй семантический HTML / Radix-примитив в сгенерированном компоненте.
2. Добавь a11y-сценарий компонента в `src/shared/tests/stories/Accessibility.stories.tsx`.

---

## 8. Storybook и документация компонентов

### Запуск

```bash
npm run storybook      # dev-сервер на http://localhost:6006
npm run build-storybook  # статическая сборка
```

### Контракт для каждого примитива

Файлы лежат в `src/shared/tests/stories/`:

1. **`<PascalName>.stories.tsx`**:
   - `title: "Shared/UI/<PascalName>"`;
   - `tags: ["autodocs"]`;
   - интерактивная история `Playground` с Controls и `play`-проверками;
   - обёртка поверхности `bg-app-bg text-fg` (в `.storybook/preview.tsx` задан `layout: "fullscreen"`);
   - утилиты `expect`, `fn`, `userEvent`, `within` импортируются из `"storybook/test"` (Storybook 10, **не** `@storybook/test`).
2. **`<PascalName>.mdx`** — прикреплённая страница документации:

   ```mdx
   import { Meta } from "@storybook/addon-docs/blocks";
   import { ComponentStories } from "./Component.stories";

   <Meta of={ComponentStories} name="Рекомендации" />
   ```

   Обязательные разделы: «Когда использовать», «Не использовать», «Варианты», «Доступность». Указывай только реально существующие пропсы и ARIA-атрибуты.

### Отдельный сайт документации

Сайт в `docs/` — изолированное Next.js-приложение на Nextra 4. Он не меняет Vite-сборку продукта и имеет собственный lockfile.

```bash
npm run docs:install
npm run docs:dev
npm run docs:check
npm run docs:build
npm run docs:preview
npm run docs:test:smoke
```

- Storybook остаётся нормативным API конкретного примитива.
- Сайт документирует принципы, архитектуру, foundations, индекс компонентов и сквозные паттерны.
- Индекс 19 примитивов и токены генерируются из исходников репозитория скриптом `docs/scripts/sync-data.mjs`; ручная копия списка запрещена.
- `npm run docs:check` проверяет актуальность generated-данных и типы, `npm run docs:build` создаёт статический экспорт и индекс Pagefind.
- `npm run docs:preview` открывает собранный `docs/out` на `http://127.0.0.1:4173`, `npm run docs:test:smoke` проверяет этот же артефакт в Chromium. Перед первым запуском тестов нужен `npm run docs:install:browser`.
- В опубликованном `nextra-theme-docs@4.6.1` есть регрессия валидации `children`; минимальный воспроизводимый patch хранится в `docs/patches/` и применяется через `patch-package`. Причины patch и `overrides`, а также порядок обновления Nextra описаны в [`docs/README.md`](./docs/README.md).
- Карточки каталога ведут в Autodocs и Playground Storybook. По умолчанию используется `http://localhost:6006`; другой адрес задаётся переменной `NEXT_PUBLIC_STORYBOOK_URL` при сборке.

---

## 9. Тестирование

### Unit и integration

```bash
npm run test:unit         # vitest.unit.config.ts, окружение jsdom
npm run test:integration  # vitest.integration.config.ts
```

### Ловушка моков в unit-тестах

Глобальный `setup.ts` заранее подгружает реальные модули (включая MSW). Поэтому unit-тесты, подменяющие API-модули через `vi.mock`, обязаны:

1. начинаться с `vi.hoisted(() => vi.resetModules());`;
2. импортировать мокаемые функции по глубокому пути (например, `.../api/*.api`), а **не** через barrel-слайс `index.ts`.

### Браузерные тесты Storybook (Playwright Chromium)

```bash
npm run test:storybook  # все истории
npm run test:a11y       # axe-core: браузерные сценарии примитивов в светлой/тёмной темах
```

Нюансы Radix + axe, которые важно знать:

- для `DropdownMenu` используется `modal={false}` (иначе падает `aria-hidden-focus`);
- `aria-busy` вешается на сам `role="menu"`, а не на вложенный `<div>` (правило `aria-required-children`).

### E2E (Playwright)

```bash
npm run test:e2e:install  # перед первым запуском: установка Chromium
npm run test:e2e          # прогон поверх dev-сервера с MSW на 127.0.0.1:4173
npm run test:e2e:ui       # интерактивный режим
```

### Сетевой слой и MSW

Сетевой слой работает на нативном `fetch` (обёртка `apiFetch`) и мокается через **MSW 2**. Сервис-воркер генерируется командой `npm run msw:worker`, которая автоматически вызывается в `npm run dev` и `npm run build` (генерирует и патчит `public/mockServiceWorker.js`).

---

## 10. Git-процесс

### Pre-commit

husky + lint-staged на индексированных файлах:

- `eslint --fix` для `*.{ts,tsx,js,jsx}`;
- `prettier --write` для `*.{ts,tsx,js,jsx}` и `*.{css,md,json}`.

### Сообщения коммитов

Проверяются `commitlint` по Conventional Commits. Основные типы:

- `feat:` — новая функциональность;
- `fix:` — исправление бага;
- `docs:` — документация;
- `refactor:` — рефакторинг без изменения поведения;
- `test:` — тесты;
- `chore:` — инфраструктура и рутинные задачи.

---

## 11. Проверки перед PR

Базовый локальный прогон качества:

```bash
npm run ci
```

Последовательность внутри `npm run ci`:

1. `tokens:check` — актуальность сгенерированных токенов;
2. `ci:lint` — ESLint с `--max-warnings 0`;
3. `ci:format` — Prettier;
4. `ci:steiger` — проверка FSD-структуры;
5. `ci:typecheck` — `tsc -b`;
6. `ci:test` — unit + integration тесты.

В CI дополнительно выполняются `tokens:sync:check`, `tokens:sync:html:check`, `design:drift:components:strict`, `build` + `smoke:preview`, `size`, а также отдельные browser/docs jobs.

Для UI-изменений дополнительно прогони `npm run test:storybook` и `npm run test:a11y`, для пользовательских сценариев — `npm run test:e2e`. Для изменений сайта документации — `npm run docs:check` и `npm run docs:build`.

Контроль размера бандла (`size-limit`): требует собранный `dist`, поэтому выполняется после `npm run build`:

```bash
npm run build
npm run size
```

Бюджеты Brotli: стартовый JS 320 kB, все JS-чанки 750 kB, CSS 20 kB. Превышение лимита роняет и локальный прогон, и CI-шаг «Проверка бюджета размера бандла».

---

## 12. Changesets и релизы

Пакет приватный (`private: true`) — npm-публикации нет, но versioning и CHANGELOG ведутся через Changesets.

Для заметных изменений в UI, дизайн-системе или функциональности:

```bash
npm run changeset
```

Выбери тип (`patch` / `minor` / `major`) и напиши краткое описание изменения. Сгенерированный файл `.changeset/*.md` коммитится вместе с PR.

При мерже в `main` workflow `.github/workflows/release.yml` (_changesets/action@v2_) создаёт или обновляет PR «Version Packages», который обновляет версию и `CHANGELOG.md`.

---

## Полезные ссылки

- Быстрый старт и стек: [README.md](./README.md)
- История изменений: [CHANGELOG.md](./CHANGELOG.md)
- Методология FSD: <https://feature-sliced.design/ru/>
