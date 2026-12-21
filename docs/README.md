# Сайт документации дизайн-системы

Изолированное Next.js-приложение на Nextra 4. Это воспроизводимый эталон
документации дизайн-системы, а не часть Vite-приложения: у каталога свой
`package.json`, lockfile, React 18 и статический export. Публичный деплой
намеренно не настроен, но `docs/out` можно открыть на любом статическом
хостинге без сервера Next.js.

## Быстрый старт

```powershell
npm run docs:install
npm run docs:dev
```

Dev-сервер доступен на `http://localhost:3000`. Корневые `npm ci` и
`npm run ci` сайт не устанавливают и не проверяют: он живёт отдельно.

## Проверки

```powershell
npm run docs:check
npm run docs:build
npm run docs:preview
npm run docs:install:browser
npm run docs:test:smoke
```

| Шаг                    | Что проверяет                                                                      |
| ---------------------- | ---------------------------------------------------------------------------------- |
| `docs:check`           | generated-данные совпадают с исходниками и TypeScript проходит                     |
| `docs:build`           | статический export и индекс Pagefind                                               |
| `docs:preview`         | отдаёт уже собранный `docs/out` на `http://127.0.0.1:4173`                         |
| `docs:install:browser` | ставит Chromium для smoke-тестов                                                   |
| `docs:test:smoke`      | 11 маршрутов, внутренние ссылки и 404, поиск, тему, ссылки в Storybook и исходники |

Smoke-тесты запускают `docs/out`, а не dev-сервер: только так проверяется
артефакт, который в реальном проекте ушёл бы на хостинг. Поэтому перед
`docs:test:smoke` нужен `docs:build`.

## Источники истины

- Токены: `src/shared/config/tokens.json`.
- Публичный API примитива: его исходник и Storybook.
- Индекс компонентов и палитра для сайта: генерируются
  `docs/scripts/sync-data.mjs` из `src/shared/ui` и `tokens.json`.

Не редактируйте `docs/generated/design-data.ts` и не заводите второй список
компонентов вручную. После добавления примитива:

1. добавьте категорию и описание в `componentMetadata` скрипта;
2. выполните `npm run data:sync --prefix docs`;
3. проверьте `npm run docs:check`.

Карточки каталога ведут в Storybook по умолчанию на
`http://localhost:6006`. Для другого контура задайте при сборке:

```powershell
$env:NEXT_PUBLIC_STORYBOOK_URL = "https://storybook.example.com"
npm run docs:build
```

Значение встраивается в статический HTML на этапе сборки.

## Патч Nextra

`nextra-theme-docs@4.6.1` содержит регрессию: `Layout` разбирает пропсы как
`{ children, ...themeConfig }`, затем валидирует остаток схемой
`LayoutPropsSchema`, но схема требует `children`. В результате на каждой
странице появляется `Invalid input ... at children`.

Патч `docs/patches/nextra-theme-docs+4.6.1.patch` возвращает `children` в
объект перед `safeParse`, не отключая валидацию остальных полей. Его
применяет `patch-package` из `postinstall` после `npm ci --prefix docs`.

Порядок обновления Nextra:

1. поднимите версии `nextra` и `nextra-theme-docs` одновременно;
2. если `patch-package` сообщает о неприменимом патче, изучите
   `docs/node_modules/nextra-theme-docs/dist/layout.js`;
3. при сохранении ошибки пересоздайте патч под новую версию и обновите имя
   файла;
4. если ошибки нет, удалите патч и зависимость `patch-package`, а затем
   проверьте `npm ci --prefix docs` без `postinstall`-патча;
5. выполните полный цикл: `docs:check` -> `docs:build` ->
   `docs:test:smoke` -> `npm audit --prefix docs`.

Патч проверяется на чистой установке: изменение `node_modules` без
пересоздания файла в `docs/patches` не считается исправлением.

## Overrides

`overrides` в `docs/package.json` фиксируют безопасные и совместимые
транзитивные версии. Это не прямые зависимости сайта:

| Пакет       | Зачем зафиксирован                                                         |
| ----------- | -------------------------------------------------------------------------- |
| `katex`     | цепочка Nextra -> mermaid/rehype-katex/remark-math                         |
| `minimatch` | цепочка Nextra -> ts-morph -> `@ts-morph/common`                           |
| `postcss`   | CSS-конвейер Next.js                                                       |
| `zod`       | `nextra-theme-docs` объявляет `zod ^4.1.12`; фиксируется совместимый 4.6.x |

Источник истины по уязвимостям — фактический вывод
`npm audit --prefix docs`, а не комментарии в конфиге. При обновлении
Nextra пересоберите audit и удалите override, если новая цепочка уже
приносит безопасную версию.

## Границы

- Сайт не публикуется: деплой, домен, аналитика и внешние интеграции не
  настроены.
- React 18 внутри `docs/` не влияет на React 19 продуктового Vite-приложения.
- Storybook остаётся нормативным API примитива; сайт даёт обзор и ссылки.
- Полный поиск и навигация работают только в собранном экспорте.
