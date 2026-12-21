# Правила работы с music-store-project

## Архитектура

- Приложение: Node.js 24.x, npm >= 11, React 19, Vite 8 и TypeScript. Для маршрутизации используется TanStack Router, для серверного состояния TanStack Query, для машин состояний XState.
- Соблюдайте Feature-Sliced Design (FSD) и существующие границы слоёв в `src/`. Новые зависимости между слоями проверяйте через `npm run ci:steiger`.
- Для UI сохраняйте существующие паттерны Tailwind CSS 4, Radix UI и `cva`. Общие примитивы находятся в `src/shared/ui/`. Не меняйте существующие `data-slot` без необходимости: на них могут ссылаться стили и тесты.
- Истории общих примитивов размещаются в `src/shared/tests/stories/`, модульные тесты рядом с тестами соответствующего слайса или слоя. Для сетевых сценариев используйте существующие моки MSW.
- Форматирование задаёт `.prettierrc`: LF, отступ 2, двойные кавычки, точки с запятой, `trailingComma: all`, `printWidth: 80`.

## Дизайн-токены

- Источник токенов: `design/`. После изменений запустите `npm run tokens:sync`, затем `npm run tokens:build`. Не редактируйте вручную промежуточный `src/shared/config/tokens.json` и артефакты Style Dictionary, включая `src/app/styles/tokens.css` и `src/shared/config/tokens.ts`.
- Для синхронизации из HTML-экспорта используйте `npm run tokens:sync:html` и проверку `npm run tokens:sync:html:check`.

## Проверки

| Команда                                                                               | Назначение                                                                |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `npm run ci`                                                                          | Токены, ESLint, Prettier, Steiger, типы, модульные и интеграционные тесты |
| `npm run ci:typecheck`                                                                | Проверка TypeScript (`tsc -b`)                                            |
| `npm run test:unit -- <путь>`                                                         | Целевой модульный тест через `vitest.unit.config.ts`                      |
| `npm run test:unit:coverage`                                                          | Модульные тесты с покрытием и порогом 80%                                 |
| `npm run test:integration`                                                            | Интеграционные тесты                                                      |
| `npm run test:e2e`                                                                    | Playwright, тесты `src/app/tests/e2e/` без визуальной группы              |
| `npm run tokens:sync:check`, `npm run tokens:sync:html:check`, `npm run tokens:check` | Актуальность токенов и сгенерированных артефактов                         |
| `npm run design:drift:components`                                                     | Проверка каталога компонентов                                             |

Для локальной правки запускайте относящиеся к ней проверки.
