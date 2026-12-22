import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Stack } from "../../ui/stack";

describe("Stack", () => {
  it('рендерит data-slot="stack"', () => {
    render(<Stack>Контент</Stack>);

    expect(screen.getByText("Контент")).toHaveAttribute("data-slot", "stack");
  });

  it("по умолчанию использует flex, flex-col, gap-4, items-stretch и justify-start", () => {
    render(<Stack>Контент</Stack>);

    const stack = screen.getByText("Контент");

    expect(stack).toHaveClass(
      "flex",
      "flex-col",
      "gap-4",
      "items-stretch",
      "justify-start",
    );
  });

  it('direction="horizontal" → flex-row и без flex-col', () => {
    render(<Stack direction="horizontal">Контент</Stack>);

    const stack = screen.getByText("Контент");

    expect(stack).toHaveClass("flex-row");
    expect(stack).not.toHaveClass("flex-col");
  });

  it("gap={8} → gap-8", () => {
    render(<Stack gap={8}>Контент</Stack>);

    expect(screen.getByText("Контент")).toHaveClass("gap-8");
  });

  it('align="center" → items-center', () => {
    render(<Stack align="center">Контент</Stack>);

    expect(screen.getByText("Контент")).toHaveClass("items-center");
  });

  it('justify="between" → justify-between', () => {
    render(<Stack justify="between">Контент</Stack>);

    expect(screen.getByText("Контент")).toHaveClass("justify-between");
  });

  it('as="section" рендерит тег SECTION', () => {
    render(<Stack as="section">Контент</Stack>);

    expect(screen.getByText("Контент").tagName).toBe("SECTION");
  });

  it("пробрасывает ref на корневой узел", () => {
    const ref = createRef<HTMLDivElement>();

    render(<Stack ref={ref}>Контент</Stack>);

    expect(ref.current).toBe(screen.getByText("Контент"));
  });

  it("применяет переданный className", () => {
    render(<Stack className="custom-stack">Контент</Stack>);

    expect(screen.getByText("Контент")).toHaveClass("custom-stack");
  });

  it("отрисовывает children", () => {
    render(
      <Stack>
        <p>Дочерний элемент</p>
      </Stack>,
    );

    expect(screen.getByText("Дочерний элемент")).toBeInTheDocument();
  });
});
