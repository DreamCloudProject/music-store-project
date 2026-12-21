/**
 * Типы операций (EdgeKind) для информера операций: тон, смысл, визуальный
 * паттерн таблиц. Тон — тот же род, что dir "write"/"read" инспектора кеша.
 */

import type { EdgeKind } from "../ui/dsm-model";

export type OperationTone = "write" | "read" | "route";

export const operationToneLabel: Record<OperationTone, string> = {
  write: "запись",
  read: "чтение",
  route: "маршрут",
};

export type OperationCategory = {
  kind: EdgeKind;
  tone: OperationTone;
  title: string;
  description: string;
  /** Визуальный паттерн таблиц информера. */
  pattern: string;
};

export const operationCategories: readonly OperationCategory[] = [
  {
    kind: "upsert",
    tone: "write",
    title: "Запись единиц",
    description:
      "страница пишет тела в чужие ключи 1:1 по id. overwrite persist того же ключа",
    pattern: "страница → единица · gate upsert на перезаписанной строке",
  },
  {
    kind: "ingest",
    tone: "write",
    title: "Допись posting",
    description:
      "карточка дописывает posting list карты: GROUP BY столбца, не свой GET",
    pattern: "карточка → карта · accentHeads на ключе группировки",
  },
  {
    kind: "peek",
    tone: "read",
    title: "Чтение из склада",
    description: "observer читает чужие ячейки: join ids × тел, ∪/∩ на мешке",
    pattern: "ids + тела → выдача · join cap/cup · без тела drop",
  },
  {
    kind: "prefetch",
    tone: "read",
    title: "Дозагрузка дыр",
    description:
      "missing единицы по hover: GET только отсутствующих, существующие не трогаем",
    pattern: "есть + нет → fetched · gate keep на существующих",
  },
  {
    kind: "params",
    tone: "route",
    title: "Параметры ключа",
    description:
      "не данные — часть identity среза: выбор в queryKey того же list",
    pattern: "выбор → params ключа · не peek тел",
  },
  {
    kind: "placeholder",
    tone: "route",
    title: "Черновик observer",
    description:
      "placeholderData того же observer: шиммер, не peek чужого ключа",
    pattern: "канон → черновик · status shimmer до тела",
  },
  {
    kind: "next-page",
    tone: "write",
    title: "Хвост страницы",
    description: "page 2+ / reload хвост в potential, не цикл канона list",
    pattern: "страница → potential · seq по страницам",
  },
  {
    kind: "session",
    tone: "write",
    title: "Сессионный сброс",
    description: "logout снимает личное: clear всех ключей, не setQueryData",
    pattern: "сессия → личное · gate drop на снятом",
  },
] as const;

export function operationCategoryOf(kind: EdgeKind): OperationCategory {
  return operationCategories.find((row) => row.kind === kind)!;
}

/** Цветовые классы тона: те же роды, что в инспекторе (write жёлтый, read синий). */
export const operationToneClass: Record<OperationTone, string> = {
  write: "text-[#f59e0b]",
  read: "text-[#7dd3fc]",
  route: "text-[#86efac]",
};
