export type ComponentEntry = {
  name: string;
  description: string;
  category:
    | "Формы"
    | "Навигация"
    | "Состояния"
    | "Оверлеи"
    | "Данные"
    | "Раскладка";
  source: string;
  storyId: string;
};

export type TokenSwatch = {
  name: string;
  variable: string;
  value: string;
  darkValue?: string;
};

export const components: ComponentEntry[] = [
  {
    name: "Badge",
    description: "Компактная метка для статуса и категории.",
    category: "Данные",
    source: "src/shared/ui/badge.tsx",
    storyId: "shared-ui-badge",
  },
  {
    name: "Button",
    description: "Основной элемент запуска действия.",
    category: "Формы",
    source: "src/shared/ui/button.tsx",
    storyId: "shared-ui-button",
  },
  {
    name: "Carousel",
    description: "Прокручиваемая коллекция элементов.",
    category: "Данные",
    source: "src/shared/ui/carousel.tsx",
    storyId: "shared-ui-carousel",
  },
  {
    name: "Collapsible",
    description: "Сворачиваемый контент с доступным триггером.",
    category: "Навигация",
    source: "src/shared/ui/collapsible.tsx",
    storyId: "shared-ui-collapsible",
  },
  {
    name: "Container",
    description: "Ограничивает ширину и центрирует содержимое страницы.",
    category: "Раскладка",
    source: "src/shared/ui/container.tsx",
    storyId: "shared-ui-container",
  },
  {
    name: "DropdownMenu",
    description: "Меню действий и вариантов выбора.",
    category: "Навигация",
    source: "src/shared/ui/dropdown-menu.tsx",
    storyId: "shared-ui-dropdownmenu",
  },
  {
    name: "FilterSelect",
    description: "Фильтрация с одиночным или множественным выбором.",
    category: "Формы",
    source: "src/shared/ui/filter-select.tsx",
    storyId: "shared-ui-filterselect",
  },
  {
    name: "Grid",
    description:
      "Двумерная сетка с фиксированным числом колонок или автораскладкой.",
    category: "Раскладка",
    source: "src/shared/ui/grid.tsx",
    storyId: "shared-ui-grid",
  },
  {
    name: "Input",
    description: "Базовое текстовое поле формы.",
    category: "Формы",
    source: "src/shared/ui/input.tsx",
    storyId: "shared-ui-input",
  },
  {
    name: "InputGroup",
    description: "Группа связанных полей и контролов.",
    category: "Формы",
    source: "src/shared/ui/input-group.tsx",
    storyId: "shared-ui-inputgroup",
  },
  {
    name: "InputOTP",
    description: "Ввод кода подтверждения по символам.",
    category: "Формы",
    source: "src/shared/ui/input-otp.tsx",
    storyId: "shared-ui-inputotp",
  },
  {
    name: "ScrollArea",
    description: "Прокручиваемая область с кастомным скроллбаром.",
    category: "Навигация",
    source: "src/shared/ui/scroll-area.tsx",
    storyId: "shared-ui-scrollarea",
  },
  {
    name: "SearchField",
    description: "Поле поиска с очисткой и состоянием загрузки.",
    category: "Формы",
    source: "src/shared/ui/search-field.tsx",
    storyId: "shared-ui-searchfield",
  },
  {
    name: "Sheet",
    description: "Боковая панель поверх текущего контекста.",
    category: "Оверлеи",
    source: "src/shared/ui/sheet.tsx",
    storyId: "shared-ui-sheet",
  },
  {
    name: "Skeleton",
    description: "Заглушка для ещё не загруженного содержимого.",
    category: "Состояния",
    source: "src/shared/ui/skeleton.tsx",
    storyId: "shared-ui-skeleton",
  },
  {
    name: "Slider",
    description: "Выбор числового значения в диапазоне.",
    category: "Формы",
    source: "src/shared/ui/slider.tsx",
    storyId: "shared-ui-slider",
  },
  {
    name: "Stack",
    description: "Одномерный поток элементов с единым шагом.",
    category: "Раскладка",
    source: "src/shared/ui/stack.tsx",
    storyId: "shared-ui-stack",
  },
  {
    name: "StaleRefetchText",
    description: "Индикатор устаревших данных во время обновления.",
    category: "Состояния",
    source: "src/shared/ui/stale-refetch-text.tsx",
    storyId: "shared-ui-stalerefetchtext",
  },
  {
    name: "Table",
    description: "Семантическая таблица для структурированных данных.",
    category: "Данные",
    source: "src/shared/ui/table.tsx",
    storyId: "shared-ui-table",
  },
];

export const coreColorSwatches: TokenSwatch[] = [
  {
    name: "white",
    variable: "--core-color-white",
    value: "#ffffff",
  },
  {
    name: "black",
    variable: "--core-color-black",
    value: "#000000",
  },
  {
    name: "blackAlpha50",
    variable: "--core-color-blackAlpha50",
    value: "rgba(0, 0, 0, 0.5)",
  },
  {
    name: "50",
    variable: "--core-color-neutral-50",
    value: "#f6f5f3",
  },
  {
    name: "100",
    variable: "--core-color-neutral-100",
    value: "#f4f5f6",
  },
  {
    name: "150",
    variable: "--core-color-neutral-150",
    value: "#e8e8e8",
  },
  {
    name: "200",
    variable: "--core-color-neutral-200",
    value: "#e8e7e5",
  },
  {
    name: "300",
    variable: "--core-color-neutral-300",
    value: "#d9d9d9",
  },
  {
    name: "350",
    variable: "--core-color-neutral-350",
    value: "#d0cece",
  },
  {
    name: "400",
    variable: "--core-color-neutral-400",
    value: "#cfcfcf",
  },
  {
    name: "450",
    variable: "--core-color-neutral-450",
    value: "#b0b0b0",
  },
  {
    name: "500",
    variable: "--core-color-neutral-500",
    value: "#acacac",
  },
  {
    name: "600",
    variable: "--core-color-neutral-600",
    value: "#797979",
  },
  {
    name: "650",
    variable: "--core-color-neutral-650",
    value: "#6b7280",
  },
  {
    name: "700",
    variable: "--core-color-neutral-700",
    value: "#696969",
  },
  {
    name: "750",
    variable: "--core-color-neutral-750",
    value: "#4e4e4e",
  },
  {
    name: "800",
    variable: "--core-color-neutral-800",
    value: "#4b4949",
  },
  {
    name: "850",
    variable: "--core-color-neutral-850",
    value: "#313131",
  },
  {
    name: "900",
    variable: "--core-color-neutral-900",
    value: "#1a1a1a",
  },
  {
    name: "950",
    variable: "--core-color-neutral-950",
    value: "#181818",
  },
  {
    name: "200",
    variable: "--core-color-purple-200",
    value: "#d9b6ff",
  },
  {
    name: "400",
    variable: "--core-color-purple-400",
    value: "#b672ff",
  },
  {
    name: "500",
    variable: "--core-color-purple-500",
    value: "#ad61ff",
  },
  {
    name: "800",
    variable: "--core-color-purple-800",
    value: "#3f007d",
  },
  {
    name: "900",
    variable: "--core-color-purple-900",
    value: "#271a58",
  },
];

export const semanticColorSwatches: TokenSwatch[] = [
  {
    name: "appBg",
    variable: "--app-bg",
    value: "#ffffff",
    darkValue: "#181818",
  },
  {
    name: "sidebarBg",
    variable: "--sidebar-bg",
    value: "#f6f5f3",
    darkValue: "#181818",
  },
  {
    name: "fg",
    variable: "--fg",
    value: "#181818",
    darkValue: "#ffffff",
  },
  {
    name: "fgMuted",
    variable: "--fg-muted",
    value: "#4e4e4e",
    darkValue: "#4e4e4e",
  },
  {
    name: "borderStrong",
    variable: "--border-strong",
    value: "#181818",
    darkValue: "#ffffff",
  },
  {
    name: "borderMuted",
    variable: "--border-muted",
    value: "#4e4e4e",
    darkValue: "#4e4e4e",
  },
  {
    name: "surfaceElevated",
    variable: "--surface-elevated",
    value: "#ffffff",
    darkValue: "#313131",
  },
  {
    name: "surfaceMuted",
    variable: "--surface-muted",
    value: "#f4f5f6",
    darkValue: "#313131",
  },
  {
    name: "accentHover",
    variable: "--accent-hover",
    value: "#d9b6ff",
    darkValue: "#d9b6ff",
  },
  {
    name: "accentActive",
    variable: "--accent-active",
    value: "#ad61ff",
    darkValue: "#ad61ff",
  },
  {
    name: "accentSelected",
    variable: "--accent-selected",
    value: "#b672ff",
    darkValue: "#b672ff",
  },
  {
    name: "badge",
    variable: "--badge",
    value: "#ad61ff",
    darkValue: "#ad61ff",
  },
  {
    name: "skeleton",
    variable: "--skeleton",
    value: "#e8e7e5",
    darkValue: "#313131",
  },
];
