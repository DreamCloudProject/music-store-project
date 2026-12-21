import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "../../ui/input-otp";

describe("InputOTP", () => {
  it("отрисовывает четыре слота и разделитель между группами", () => {
    const { container } = render(
      <InputOTP maxLength={4} aria-label="Код">
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          <InputOTPSlot index={2} />
          <InputOTPSlot index={3} />
        </InputOTPGroup>
      </InputOTP>,
    );

    expect(
      container.querySelectorAll('[data-slot="input-otp-slot"]'),
    ).toHaveLength(4);
    expect(screen.getByRole("separator")).toBeInTheDocument();
  });

  it("передаёт ref и className полю ввода", () => {
    const ref = createRef<HTMLInputElement>();

    render(
      <InputOTP ref={ref} maxLength={1} aria-label="Код" className="custom-otp">
        <InputOTPSlot index={0} />
      </InputOTP>,
    );

    const input = screen.getByRole("textbox", { name: "Код" });

    expect(ref.current).toBe(input);
    expect(input).toHaveClass("custom-otp");
  });

  it("отображает введённые символы в слотах по их индексам", () => {
    const onChange = vi.fn();
    const { container } = render(
      <InputOTP maxLength={2} aria-label="Код" onChange={onChange}>
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
        </InputOTPGroup>
      </InputOTP>,
    );

    fireEvent.change(screen.getByRole("textbox", { name: "Код" }), {
      target: { value: "37" },
    });

    const slots = container.querySelectorAll('[data-slot="input-otp-slot"]');

    expect(onChange).toHaveBeenCalledWith("37");
    expect(slots[0]).toHaveTextContent("3");
    expect(slots[1]).toHaveTextContent("7");
  });
});
