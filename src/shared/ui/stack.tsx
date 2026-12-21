import * as React from "react";
import { cn } from "../lib/utils";

/**
 * Пропсы компонента Stack.
 */
export interface StackProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * Направление основной оси компоновки.
   * @default "vertical"
   */
  direction?: "vertical" | "horizontal";
  /**
   * Размер отступа между дочерними элементами (шкала Tailwind).
   * @default 4
   */
  gap?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12;
  /**
   * Выравнивание элементов по поперечной оси.
   * @default "stretch"
   */
  align?: "start" | "center" | "end" | "stretch" | "baseline";
  /**
   * Распределение элементов по основной оси.
   * @default "start"
   */
  justify?: "start" | "center" | "end" | "between" | "around" | "evenly";
  /**
   * Тег (или компонент), который будет использоваться как корневой элемент.
   * @default "div"
   */
  as?: React.ElementType;
}

const stackDirections: Record<NonNullable<StackProps["direction"]>, string> = {
  vertical: "flex-col",
  horizontal: "flex-row",
};

const stackGaps: Record<NonNullable<StackProps["gap"]>, string> = {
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

const stackAligns: Record<NonNullable<StackProps["align"]>, string> = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
  baseline: "items-baseline",
};

const stackJustifies: Record<NonNullable<StackProps["justify"]>, string> = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  between: "justify-between",
  around: "justify-around",
  evenly: "justify-evenly",
};

/**
 * Stack — флекс-контейнер для вертикальной или горизонтальной раскладки.
 *
 * Направление, отступы и выравнивание задаются только статическими классами
 * Tailwind, поэтому классы всегда попадают в итоговый CSS.
 */
const Stack = React.forwardRef<HTMLDivElement, StackProps>(
  (
    {
      direction = "vertical",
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
        data-slot="stack"
        className={cn(
          "flex",
          stackDirections[direction],
          stackGaps[gap],
          stackAligns[align],
          stackJustifies[justify],
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Stack.displayName = "Stack";

export { Stack };
