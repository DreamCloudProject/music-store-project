import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Input } from "../../ui/input";

describe("Input", () => {
  it("применяет рамку варианта default вместо нижней границы", () => {
    render(
      <Input variant="default" aria-label="Имя" className="custom-input" />,
    );

    const input = screen.getByRole("textbox", { name: "Имя" });

    expect(input).toHaveClass("border-input", "rounded-md", "custom-input");
    expect(input).not.toHaveClass("border-auth-control-border");
  });

  it("передаёт ref и нативные атрибуты полю", () => {
    const ref = createRef<HTMLInputElement>();

    render(<Input ref={ref} type="password" aria-label="Пароль" disabled />);

    const input = screen.getByLabelText("Пароль");

    expect(ref.current).toBe(input);
    expect(input).toHaveAttribute("type", "password");
    expect(input).toBeDisabled();
  });

  it("передаёт новое значение обработчику onChange", () => {
    const onChange = vi.fn();

    render(
      <Input
        aria-label="Имя"
        onChange={(event) => onChange(event.currentTarget.value)}
      />,
    );

    fireEvent.change(screen.getByRole("textbox", { name: "Имя" }), {
      target: { value: "Анна" },
    });

    expect(onChange).toHaveBeenCalledWith("Анна");
  });
});
