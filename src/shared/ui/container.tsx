import * as React from "react";
import { cn } from "../lib/utils";

/**
 * Пропсы компонента Container.
 */
export interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * Максимальная ширина контейнера.
   * @default "md"
   */
  size?: "sm" | "md" | "lg" | "xl" | "full";
  /**
   * Тег (или компонент), который будет использоваться как корневой элемент.
   * @default "div"
   */
  as?: React.ElementType;
}

const containerSizes: Record<NonNullable<ContainerProps["size"]>, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  full: "max-w-none",
};

/**
 * Контейнер центрирует контент по горизонтали и ограничивает его максимальную ширину.
 *
 * Внутренние отступы компонент НЕ добавляет: горизонтальные отступы
 * (например, `px-4`) задаются через проп `className`.
 */
const Container = React.forwardRef<HTMLDivElement, ContainerProps>(
  ({ size = "md", as, className, ...props }, ref) => {
    const Comp = as ?? "div";

    return (
      <Comp
        data-slot="container"
        className={cn("mx-auto w-full", containerSizes[size], className)}
        ref={ref}
        {...props}
      />
    );
  },
);
Container.displayName = "Container";

export { Container };
