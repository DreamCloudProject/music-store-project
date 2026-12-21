import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Grid } from "../../ui/grid";

describe("Grid", () => {
  it("рендерит элемент с data-slot='grid' и базовыми классами", () => {
    render(<Grid>x</Grid>);
    const grid = screen.getByText("x");

    expect(grid).toHaveAttribute("data-slot", "grid");
    expect(grid).toHaveClass(
      "grid",
      "grid-cols-1",
      "gap-4",
      "items-stretch",
      "justify-start",
    );
  });

  it("применяет класс для columns={3}", () => {
    render(<Grid columns={3}>x</Grid>);
    expect(screen.getByText("x")).toHaveClass("grid-cols-3");
  });

  it("применяет auto-fit класс для columns='auto'", () => {
    render(<Grid columns="auto">x</Grid>);
    expect(screen.getByText("x")).toHaveClass(
      "grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]",
    );
  });

  it("применяет класс для gap={6}", () => {
    render(<Grid gap={6}>x</Grid>);
    expect(screen.getByText("x")).toHaveClass("gap-6");
  });

  it("применяет класс для align='center'", () => {
    render(<Grid align="center">x</Grid>);
    expect(screen.getByText("x")).toHaveClass("items-center");
  });

  it("применяет класс для justify='between'", () => {
    render(<Grid justify="between">x</Grid>);
    expect(screen.getByText("x")).toHaveClass("justify-between");
  });

  it("рендерит указанный тег через проп as", () => {
    render(<Grid as="section">x</Grid>);
    expect(screen.getByText("x").tagName).toBe("SECTION");
  });

  it("пробрасывает ref на DOM-узел", () => {
    const ref = createRef<HTMLDivElement>();
    render(<Grid ref={ref}>x</Grid>);

    expect(ref.current).toBe(screen.getByText("x"));
  });

  it("сливает className с базовыми классами", () => {
    render(<Grid className="custom-grid">x</Grid>);
    const grid = screen.getByText("x");

    expect(grid).toHaveClass("grid", "custom-grid");
  });

  it("рендерит дочерние элементы", () => {
    render(
      <Grid>
        <span>Первый</span>
        <span>Второй</span>
      </Grid>,
    );

    expect(screen.getByText("Первый")).toBeInTheDocument();
    expect(screen.getByText("Второй")).toBeInTheDocument();
  });
});
