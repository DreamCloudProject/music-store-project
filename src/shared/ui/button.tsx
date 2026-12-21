import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "../lib/utils";

export const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90",
        outline:
          "border border-input bg-background shadow-xs hover:bg-accent hover:text-accent-foreground",
        secondary:
          "bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        auth: "w-full select-none rounded-auth bg-auth text-[length:var(--auth-font-size)] font-normal leading-[var(--auth-line-height)] tracking-[var(--auth-letter-spacing)] text-auth-foreground outline-none hover:bg-auth-hover active:bg-auth-active focus-visible:bg-auth-hover focus-visible:outline-none focus-visible:ring-0 disabled:border-transparent disabled:bg-auth-disabled-bg disabled:text-auth-disabled-fg disabled:opacity-100 disabled:shadow-none disabled:ring-0 disabled:outline-none",
        "auth-outline":
          "w-full select-none rounded-auth border border-auth-control-border bg-auth-outline-bg text-[length:var(--auth-font-size)] font-normal leading-[var(--auth-line-height)] tracking-[var(--auth-letter-spacing)] text-auth-outline-fg outline-none hover:bg-auth-outline-hover-bg active:bg-auth-outline-active-bg focus-visible:bg-auth-outline-hover-bg focus-visible:outline-none focus-visible:ring-0 disabled:border-auth-disabled-bg disabled:bg-auth-disabled-bg disabled:text-auth-disabled-fg disabled:opacity-100 disabled:shadow-none disabled:ring-0 disabled:outline-none",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
        auth: "h-auto min-h-0 px-0 py-[var(--auth-padding-y)]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Рендерить дочерний элемент через Radix Slot вместо `<button>`, наследуя стили и пропсы. */
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const resolvedSize =
      size ??
      (variant === "auth" || variant === "auth-outline" ? "auth" : "default");
    return (
      <Comp
        data-slot="button"
        className={cn(
          buttonVariants({ variant, size: resolvedSize, className }),
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button };
