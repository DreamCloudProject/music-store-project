import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Skeleton } from "../../ui/skeleton";

describe("Skeleton", () => {
  it("сохраняет оформление заглушки при добавлении классов размеров", () => {
    const { container } = render(<Skeleton className="h-4 w-20" />);

    expect(container.querySelector('[data-slot="skeleton"]')).toHaveClass(
      "bg-skeleton",
      "after:animate-skeleton-shimmer",
      "h-4",
      "w-20",
    );
  });

  it("пробрасывает ref и стандартные атрибуты div", () => {
    const ref = createRef<HTMLDivElement>();

    render(<Skeleton ref={ref} role="status" />);

    expect(ref.current).toBe(screen.getByRole("status"));
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });
});
