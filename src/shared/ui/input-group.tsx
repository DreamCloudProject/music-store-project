import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "../lib/utils";

import { Input } from "../ui/input";

const inputGroupAddonVariants = cva(
  "absolute z-10 flex items-center justify-center",
  {
    variants: {
      align: {
        "inline-start": "left-0 top-1/2 -translate-y-1/2",
        "inline-end": "right-0 top-1/2 -translate-y-1/2",
        "block-start": "left-0 top-0",
        "block-end": "left-0 bottom-0",
      },
    },
    defaultVariants: {
      align: "inline-start",
    },
  },
);

type InputGroupAddonAlign = NonNullable<
  VariantProps<typeof inputGroupAddonVariants>["align"]
>;

/** Контейнер поля и абсолютно позиционированных дополнений. */
const InputGroup = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<"div">
>(({ className, ...props }, ref) => {
  return (
    <div
      ref={ref}
      data-slot="input-group"
      className={cn(
        "group relative flex w-full min-w-0 items-center",
        className,
      )}
      {...props}
    />
  );
});
InputGroup.displayName = "InputGroup";

/**
 * Поле группы на базе `Input` с `variant="default"`, если не задан другой вариант.
 * Задавайте отступ под дополнения через `className` поля.
 */
const InputGroupInput = React.forwardRef<
  HTMLInputElement,
  React.ComponentPropsWithoutRef<typeof Input>
>(({ className, ...props }, ref) => {
  return (
    <Input
      ref={ref}
      data-slot="input-group-control"
      variant="default"
      className={cn("min-w-0", className)}
      {...props}
    />
  );
});
InputGroupInput.displayName = "InputGroupInput";

interface InputGroupAddonProps extends React.ComponentPropsWithoutRef<"div"> {
  /** Положение в группе: слева, справа, сверху или снизу. По умолчанию `inline-start`. */
  align?: InputGroupAddonAlign;
}

/** Дополнение поверх поля, например иконка или кнопка. Не резервирует место в раскладке. */
const InputGroupAddon = React.forwardRef<HTMLDivElement, InputGroupAddonProps>(
  ({ align = "inline-start", className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        data-slot="input-group-addon"
        data-align={align}
        className={cn(inputGroupAddonVariants({ align }), className)}
        {...props}
      />
    );
  },
);
InputGroupAddon.displayName = "InputGroupAddon";

export { InputGroup, InputGroupAddon, InputGroupInput };
