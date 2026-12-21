import * as React from "react";
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";

/** Контейнер Radix: open/defaultOpen, onOpenChange, disabled и asChild. */
const Collapsible = React.forwardRef<
  React.ComponentRef<typeof CollapsiblePrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.Root>
>((props, ref) => (
  <CollapsiblePrimitive.Root data-slot="collapsible" ref={ref} {...props} />
));
Collapsible.displayName = "Collapsible";

/** Переключатель с клавиатурным управлением; принимает пропсы Radix Trigger. */
const CollapsibleTrigger = React.forwardRef<
  React.ComponentRef<typeof CollapsiblePrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.Trigger>
>((props, ref) => (
  <CollapsiblePrimitive.Trigger
    data-slot="collapsible-trigger"
    ref={ref}
    {...props}
  />
));
CollapsibleTrigger.displayName = "CollapsibleTrigger";

/** Раскрываемая область; forceMount и остальные пропсы наследуются от Radix. */
const CollapsibleContent = React.forwardRef<
  React.ComponentRef<typeof CollapsiblePrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.Content>
>((props, ref) => (
  <CollapsiblePrimitive.Content
    data-slot="collapsible-content"
    ref={ref}
    {...props}
  />
));
CollapsibleContent.displayName = "CollapsibleContent";

export { Collapsible, CollapsibleTrigger, CollapsibleContent };
