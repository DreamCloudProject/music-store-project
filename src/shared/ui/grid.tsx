import * as React from "react";
import { cn } from "../lib/utils";

/**
 * Пропсы компонента Grid.
 */
export interface GridProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * Количество колонок сетки. Значение `"auto"` включает адаптивную
   * раскладку `auto-fit` с минимальной шириной колонки `16rem`:
   * колонки добавляются или убираются в зависимости от свободного места.
   * @default 1
   */
  columns?: 1 | 2 | 3 | 4 | 5 | 6 | 12 | "auto";
  /**
   * Отступ между ячейками сетки (gap).
   * @default 4
   */
  gap?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12;
  /**
   * Выравнивание ячеек по поперечной оси.
   * @default "stretch"
   */
  align?: "start" | "center" | "end" | "stretch" | "baseline";
  /**
   * Распределение ячеек по главной оси.
   * @default "start"
   */
  justify?: "start" | "center" | "end" | "between" | "around" | "evenly";
  /**
   * Тег (или компонент), который будет использоваться как корневой элемент.
   * @default "div"
   */
  as?: React.ElementType;
}

const gridColumns: Record<NonNullable<GridProps["columns"]>, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
  6: "grid-cols-6",
  12: "grid-cols-12",
  auto: "grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]",
};

const gridGaps: Record<NonNullable<GridProps["gap"]>, string> = {
  0: "gap-0",
  1: "gap-1",
  2: "gap-2",
  3: "gap-3",
  4: "gap-4",
  5: "gap-5",
  6: "gap-6",
  8: "gap-8",
  10: "gap-10",
  12: "gap-12",
};

const gridAligns: Record<NonNullable<GridProps["align"]>, string> = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
  baseline: "items-baseline",
};

const gridJustifies: Record<NonNullable<GridProps["justify"]>, string> = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  between: "justify-between",
  around: "justify-around",
  evenly: "justify-evenly",
};

/**
 * Grid — компонент сетки на CSS Grid.
 *
 * Управляет количеством колонок, отступом и выравниванием ячеек
 * через статические классы Tailwind, поэтому все варианты
 * заранее известны сборщику и не требуют динамической генерации.
 */
const Grid = React.forwardRef<HTMLDivElement, GridProps>(
  (
    {
      columns = 1,
      gap = 4,
      align = "stretch",
      justify = "start",
      as,
      className,
      ...props
    },
    ref,
  ) => {
    const Comp = as ?? "div";

    return (
      <Comp
        data-slot="grid"
        className={cn(
          "grid",
          gridColumns[columns],
          gridGaps[gap],
          gridAligns[align],
          gridJustifies[justify],
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Grid.displayName = "Grid";

export { Grid };
