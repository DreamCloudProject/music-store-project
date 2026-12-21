import * as React from "react";

import { cn } from "../lib/utils";

function rgbParts(color: string) {
  const rgb = color.match(/rgba?\(\s*([\d.]+)[\s,/]+([\d.]+)[\s,/]+([\d.]+)/);
  if (!rgb) return null;
  return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] as const;
}

function staleRefetchStops(color: string) {
  const parts = rgbParts(color);
  if (!parts) {
    return {
      from: "var(--stale-refetch-fallback)",
      to: "var(--stale-refetch-highlight)",
    };
  }
  const [r, g, b] = parts;
  const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return {
    from: luma > 0.92 ? "var(--stale-refetch-fallback)" : color,
    to: "var(--stale-refetch-highlight)",
  };
}

/** Нативные пропсы span (в том числе children, className, style и ARIA). */
export interface StaleRefetchTextProps extends React.ComponentProps<"span"> {
  /** Включает подсветку текста на время фонового обновления; по умолчанию false. */
  active?: boolean;
  /** Семантический HTML-элемент; по умолчанию span. */
  as?: "span" | "p";
}

export function StaleRefetchText({
  active = false,
  as = "span",
  className,
  children,
  ...props
}: StaleRefetchTextProps) {
  const ref = React.useRef<HTMLElement>(null);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!active) {
      el.removeAttribute("data-stale-refetch");
      el.style.removeProperty("--stale-refetch-from");
      el.style.removeProperty("--stale-refetch-to");
      return;
    }
    const color = getComputedStyle(el).color;
    const { from, to } = staleRefetchStops(color);
    el.style.setProperty("--stale-refetch-from", from);
    el.style.setProperty("--stale-refetch-to", to);
    el.setAttribute("data-stale-refetch", "");
    return () => {
      el.removeAttribute("data-stale-refetch");
      el.style.removeProperty("--stale-refetch-from");
      el.style.removeProperty("--stale-refetch-to");
    };
  }, [active, as]);

  return React.createElement(
    as,
    {
      ...props,
      "data-slot": "stale-refetch-text",
      ref,
      className: cn(className, active && "stale-refetch-text"),
    },
    children,
  );
}
StaleRefetchText.displayName = "StaleRefetchText";
