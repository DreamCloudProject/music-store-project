# Music Store

Фронтенд приложение музыкального магазина: каталог треков, избранное, аутентификация и дизайн-система на базе UI-примитивов.

---

## Стек

- **Сборка и язык**: Vite 8, TypeScript 6
- **UI**: React 19, Radix UI + CVA + Tailwind CSS v4 (подход shadcn/ui), Lucide
- **Состояние и данные**: Zustand 5, TanStack Query v5 (с persist в IndexedDB), XState 4
- **Роутинг и списки**: TanStack Router, TanStack Virtual
- **Сеть**: нативный `fetch` (обёртка `apiFetch`), моки — MSW 2
- **Дизайн-токены**: Style Dictionary 5 (DTCG)
- **Документация**: Storybook 10; отдельный статический сайт на Nextra 4 / Next.js 15
- **Тесты**: Vitest 4, Playwright (включая axe-core для a11y)
- **Архитектура**: Feature-Sliced Design (FSD)

---

## Как запустить

### 1. Клонировать репозиторий

```bash
git clone https://github.com/DreamCloudProject/music-store-project.git
cd music-store-project
```

### 2. Установить зависимости

Требования: Node.js `24.x`, npm `>=11`.

```bash
nvm use $(cat .nvmrc)
npm ci --legacy-peer-deps
npm run docs:install
# npm ci --omit=dev --legacy-peer-deps - for production
```

(или `npm install --legacy-peer-deps` — обновит lock при необходимости.)

**Важно:** флаг `--legacy-peer-deps` обязателен — `@xstate/react@3.2.2` формально не объявляет поддержку `react@19`, без флага установка падает. Этот же флаг зашит в CI-workflow репозитория.

### 3. Запустить dev-сервер

```bash
npm run dev
```

Команда автоматически сгенерирует и запатчит MSW-воркер (`public/mockServiceWorker.js`), после чего поднимет Vite. Приложение будет доступно: http://localhost:5173

### Сборка

```bash
npm run build
npm run preview
```

`npm run build` также перед сборкой обновляет MSW-воркер.

---

## Полезные команды

| Команда                                          | Что делает                                                                  |
| ------------------------------------------------ | --------------------------------------------------------------------------- |
| `npm run storybook`                              | Storybook на http://localhost:6006                                          |
| `npm run tokens:sync` / `npm run tokens:build`   | Синхронизация `design/` и сборка/проверка артефактов токенов                |
| `npm run tokens:check`                           | Проверка актуальности сгенерированных артефактов токенов                    |
| `npm run test:unit` / `npm run test:integration` | Unit (jsdom) и integration тесты (Vitest)                                   |
| `npm run test:storybook` / `npm run test:a11y`   | Браузерные тесты историй (Playwright) / axe-core a11y                       |
| `npm run test:e2e`                               | E2E (Playwright, `npm run test:e2e:install` перед первым запуском)          |
| `npm run visual:test`                            | Визуальные снимки историй Storybook (VRT, эталоны win32)                    |
| `npm run design:health`                          | Отчёт Design Health: VRT, дрейф токенов и компонентов                       |
| `npm run size`                                   | Проверка бюджета размера собранного бандла (после `npm run build`)          |
| `npm run smoke:preview`                          | Проверка собранного `dist` через Vite preview (после `npm run build`)       |
| `npm run generate:component`                     | Генерация UI-примитива (Plop)                                               |
| `npm run changeset`                              | Создание changeset-файла для релиза                                         |
| `npm run docs:install`                           | Установка изолированных зависимостей сайта документации                     |
| `npm run docs:dev`                               | Nextra-документация на http://localhost:3000                                |
| `npm run docs:check` / `npm run docs:build`      | Проверка данных и типов / статическая сборка сайта документации             |
| `npm run docs:preview`                           | Локальный просмотр статического `docs/out` на http://127.0.0.1:4173         |
| `npm run docs:test:smoke`                        | Браузерные проверки собранного сайта документации (Playwright)              |
| `npm run ci`                                     | Базовый локальный прогон: токены, линт, формат, FSD, типы, unit+integration |

---

## Запуск в Docker

Из корня репозитория:

```bash
docker compose up --build
```

Приложение будет доступно на http://localhost:8080.

---

## Документация

- **Сайт дизайн-системы:** исходники в [`docs/`](./docs), запуск и проверка экспорта — [`docs/README.md`](./docs/README.md)
- **Вклад в проект** (окружение, FSD и правила импортов, стандарт UI-примитивов, тестирование, git-процесс): [CONTRIBUTING.md](./CONTRIBUTING.md)
- **История изменений:** [CHANGELOG.md](./CHANGELOG.md)
