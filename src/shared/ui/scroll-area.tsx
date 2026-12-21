import * as React from "react";
import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";

import { cn } from "../lib/utils";

/**
 * ScrollArea — обёртка над Radix ScrollArea со скрытым нативным скроллбаром.
 *
 * @prop viewportRef — ref на элемент Viewport (прокручиваемая область).
 * @prop scrollbarOrientation — ориентация полосы прокрутки: "vertical" | "horizontal", по умолчанию "vertical".
 * @prop onViewportScroll — обработчик события scroll элемента Viewport.
 */
const ScrollArea = React.forwardRef<
  React.ComponentRef<typeof ScrollAreaPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root> & {
    viewportRef?: React.Ref<HTMLDivElement>;
    scrollbarOrientation?: "vertical" | "horizontal";
    onViewportScroll?: React.UIEventHandler<HTMLDivElement>;
  }
>(
  (
    {
      className,
      children,
      viewportRef,
      scrollbarOrientation = "vertical",
      onViewportScroll,
      ...props
    },
    ref,
  ) => (
    <ScrollAreaPrimitive.Root
      ref={ref}
      className={cn("relative overflow-hidden", className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        ref={viewportRef}
        className="h-full min-h-0 w-full rounded-[inherit]"
        onScroll={onViewportScroll}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar orientation={scrollbarOrientation} />
      <ScrollAreaPrimitive.Corner className="bg-transparent" />
    </ScrollAreaPrimitive.Root>
  ),
);
ScrollArea.displayName = ScrollAreaPrimitive.Root.displayName;

/**
 * ScrollBar — полоса прокрутки внутри ScrollArea.
 *
 * @prop orientation — ориентация полосы прокрутки: "vertical" | "horizontal", по умолчанию "vertical".
 */
const ScrollBar = React.forwardRef<
  React.ComponentRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>,
  React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>
>(({ className, orientation = "vertical", ...props }, ref) => (
  <ScrollAreaPrimitive.ScrollAreaScrollbar
    ref={ref}
    orientation={orientation}
    className={cn(
      "flex touch-none select-none bg-scrollbar-track p-0 transition-colors",
      orientation === "vertical" && "h-full w-1 rounded-[10px]",
      orientation === "horizontal" && "h-1 w-full flex-col rounded-[10px]",
      className,
    )}
    {...props}
  >
    <ScrollAreaPrimitive.ScrollAreaThumb className="relative flex-1 rounded-[10px] bg-scrollbar-thumb" />
  </ScrollAreaPrimitive.ScrollAreaScrollbar>
));
ScrollBar.displayName = ScrollAreaPrimitive.ScrollAreaScrollbar.displayName;

export { ScrollArea, ScrollBar };
