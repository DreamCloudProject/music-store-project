# design/ — источник истины дизайн-токенов

Каталог `design/` эмулирует multi-file режим Tokens Studio for Figma в формате W3C DTCG. Он является редактируемым источником истины; `src/shared/config/tokens.json` и блок `#design-tokens` в `public/musiclab.html` — синхронизируемые артефакты.

## Соответствие сетов

| Файл                  | Ветка в `src/shared/config/tokens.json` |
| --------------------- | --------------------------------------- |
| `core.json`           | `core`                                  |
| `semantic/light.json` | `semantic.light`                        |
| `semantic/dark.json`  | `semantic.dark`                         |
| `component.json`      | `component`                             |

`$themes.json` описывает темы Light/Dark, `$metadata.json` — порядок наборов. `components-manifest.json` фиксирует структурный контракт 16 UI-примитивов: файлы, `data-slot`, CVA-варианты и необязательные соответствия `data-component` в HTML-макете.

## Workflow разработчика

1. Измените наборы в `design/*.json`.
2. `npm run tokens:sync` — соберите `src/shared/config/tokens.json`.
3. `npm run tokens:export:html` — обновите встроенный JSON в `public/musiclab.html`.
4. `npm run tokens:build` — сгенерируйте CSS/TS/native через Style Dictionary.
5. `npm run tokens:check` — проверьте сгенерированные артефакты.

Проверки без записи:

```bash
npm run tokens:sync:check
npm run tokens:sync:html:check
npm run design:drift:components:strict
```

`DESIGN_SOURCE=html` (или `--source=html`) читает JSON из `<script type="application/json" id="design-tokens">`; путь можно переопределить через `DESIGN_HTML_PATH`. Это альтернативный вход адаптера, а не второй независимый источник: после ручного изменения HTML его значения нужно перенести обратно в `design/`.

## Подключение реального Figma

`DESIGN_SOURCE=figma` с `FIGMA_FILE_KEY` и `FIGMA_TOKEN` вызывает `GET /v1/files/:file_key/variables/local`. Адаптер `scripts/tokens/figma-adapter.mjs` преобразует коллекции `Core`, `Semantic` (моды Light/Dark) и `Component` в W3C DTCG, включая `VARIABLE_ALIAS`, RGBA и размеры. Преобразование покрыто локальной фикстурой и unit-тестами; запрос к реальному Figma-файлу ещё не проверен.

## Важно

Значения сетов повторяют текущий `tokens.json`, а не визуальные стили всего макета. Спорные расхождения макета и приложения перечислены в `DESIGN_DRIFT.md` и отложены до ручного решения.
