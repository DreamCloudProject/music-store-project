import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "../../ui/input-group";

describe("InputGroup", () => {
  it("объединяет поле и дополнение с отдельными слотами и ref", () => {
    const groupRef = createRef<HTMLDivElement>();
    const inputRef = createRef<HTMLInputElement>();
    const addonRef = createRef<HTMLDivElement>();

    render(
      <InputGroup ref={groupRef} className="custom-group">
        <InputGroupInput ref={inputRef} aria-label="Цена" className="pl-8" />
        <InputGroupAddon ref={addonRef}>₽</InputGroupAddon>
      </InputGroup>,
    );

    const input = screen.getByRole("textbox", { name: "Цена" });
    const addon = screen.getByText("₽");

    expect(groupRef.current).toHaveAttribute("data-slot", "input-group");
    expect(groupRef.current).toHaveClass("custom-group");
    expect(groupRef.current).toContainElement(input);
    expect(groupRef.current).toContainElement(addon);
    expect(inputRef.current).toBe(input);
    expect(input).toHaveAttribute("data-slot", "input-group-control");
    expect(input).toHaveClass("border-input", "pl-8");
    expect(addonRef.current).toBe(addon);
    expect(addon).toHaveAttribute("data-slot", "input-group-addon");
    expect(addon).toHaveAttribute("data-align", "inline-start");
    expect(addon).toHaveClass("absolute", "left-0", "top-1/2");
  });

  it("позволяет переопределить вариант поля", () => {
    render(<InputGroupInput aria-label="Цена" variant="underline" />);

    const input = screen.getByRole("textbox", { name: "Цена" });

    expect(input).toHaveClass("border-auth-control-border");
    expect(input).not.toHaveClass("border-input");
  });

  it.each([
    ["inline-end", "right-0", "top-1/2"],
    ["block-start", "left-0", "top-0"],
    ["block-end", "left-0", "bottom-0"],
  ] as const)("позиционирует дополнение с align=%s", (align, x, y) => {
    render(
      <InputGroup>
        <InputGroupAddon align={align} className="custom-addon">
          Дополнение
        </InputGroupAddon>
      </InputGroup>,
    );

    const addon = screen.getByText("Дополнение");

    expect(addon).toHaveAttribute("data-align", align);
    expect(addon).toHaveClass(x, y, "custom-addon");
  });

  it("позволяет переопределить позиционирование дополнения через className", () => {
    render(
      <InputGroupAddon align="inline-end" className="right-2">
        Дополнение
      </InputGroupAddon>,
    );

    const addon = screen.getByText("Дополнение");

    expect(addon).toHaveAttribute("data-align", "inline-end");
    expect(addon).toHaveClass("right-2", "top-1/2", "-translate-y-1/2");
    expect(addon).not.toHaveClass("right-0");
  });
});
