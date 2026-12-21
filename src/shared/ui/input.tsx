import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "../lib/utils";

/** Формирует классы поля для нужного визуального варианта. */
const inputVariants = cva(
  "flex w-full bg-transparent transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        underline:
          "h-auto min-h-0 rounded-none border-0 border-b border-auth-control-border px-0 py-2 text-[length:var(--auth-font-size)] font-normal leading-[var(--auth-line-height)] tracking-[var(--auth-letter-spacing)] text-foreground placeholder:text-auth-control-border hover:border-auth-control-border-hover hover:shadow-[inset_0_-1px_0_0_var(--auth-control-border-hover)] focus-visible:border-auth-control-border-focus focus-visible:shadow-[inset_0_-1px_0_0_var(--auth-control-border-focus)]",
        default:
          "h-9 rounded-md border border-input px-3 py-1 text-sm text-foreground placeholder:text-placeholder focus-visible:ring-1 focus-visible:ring-ring",
      },
    },
    defaultVariants: {
      variant: "underline",
    },
  },
);

/** Нативные пропсы поля и его визуальный вариант. */
export interface InputProps
  extends React.ComponentProps<"input">, VariantProps<typeof inputVariants> {}

/**
 * Нативное поле ввода с `ref` на `input`.
 * `variant="underline"` (по умолчанию) оформляет нижнюю границу,
 * `variant="default"` добавляет рамку по периметру поля.
 */
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant, ...props }, ref) => {
    return (
      <input
        data-slot="input"
        type={type}
        className={cn(inputVariants({ variant, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input, inputVariants };
