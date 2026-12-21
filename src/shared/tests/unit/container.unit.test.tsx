import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Container } from "../../ui/container";

describe("Container", () => {
  it('рендерит data-slot="container"', () => {
    render(<Container>Контент</Container>);

    expect(screen.getByText("Контент")).toHaveAttribute(
      "data-slot",
      "container",
    );
  });

  it("добавляет базовые классы mx-auto и w-full", () => {
    render(<Container>Контент</Container>);

    expect(screen.getByText("Контент")).toHaveClass("mx-auto", "w-full");
  });

  it('по умолчанию использует size="md" → max-w-md', () => {
    render(<Container>Контент</Container>);

    expect(screen.getByText("Контент")).toHaveClass("max-w-md");
  });

  it('size="full" → max-w-none', () => {
    render(<Container size="full">Контент</Container>);

    expect(screen.getByText("Контент")).toHaveClass("max-w-none");
  });

  it('size="sm" → max-w-sm', () => {
    render(<Container size="sm">Контент</Container>);

    expect(screen.getByText("Контент")).toHaveClass("max-w-sm");
  });

  it('as="section" рендерит тег SECTION', () => {
    render(<Container as="section">Контент</Container>);

    expect(screen.getByText("Контент").tagName).toBe("SECTION");
  });

  it("пробрасывает ref на корневой узел", () => {
    const ref = createRef<HTMLDivElement>();

    render(<Container ref={ref}>Контент</Container>);

    expect(ref.current).toBe(screen.getByText("Контент"));
  });

  it("применяет переданный className", () => {
    render(<Container className="custom-container">Контент</Container>);

    expect(screen.getByText("Контент")).toHaveClass("custom-container");
  });

  it("отрисовывает children", () => {
    render(
      <Container>
        <p>Дочерний элемент</p>
      </Container>,
    );

    expect(screen.getByText("Дочерний элемент")).toBeInTheDocument();
  });
});
