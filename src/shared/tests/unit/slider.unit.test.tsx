import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Slider } from "../../ui/slider";

describe("Slider", () => {
  it("передаёт ref, классы частей и доступное имя", () => {
    const ref = createRef<HTMLSpanElement>();
    render(
      <Slider
        ref={ref}
        defaultValue={[30]}
        aria-label="Громкость"
        className="custom-root"
        trackClassName="custom-track"
        rangeClassName="custom-range"
        thumbClassName="custom-thumb"
      />,
    );
    expect(ref.current).toHaveAttribute("data-slot", "slider");
    expect(ref.current).toHaveClass(
      "custom-root",
      "h-[var(--slider-cross-size)]",
    );
    for (const part of ["track", "range", "thumb"]) {
      expect(
        ref.current?.querySelector(`[data-slot="slider-${part}"]`),
      ).toHaveClass(`custom-${part}`);
    }
    const thumb = screen.getByRole("slider", { name: "Громкость" });
    expect(thumb).toHaveAttribute("aria-valuenow", "30");
    expect(thumb).toHaveAttribute("aria-valuemin", "0");
    expect(thumb).toHaveAttribute("aria-valuemax", "100");
  });

  it("управляется клавиатурой с учётом шага и границ", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <Slider
        defaultValue={[4]}
        min={0}
        max={10}
        step={2}
        aria-label="Позиция"
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      />,
    );
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith([6]);
    expect(onValueCommit).toHaveBeenLastCalledWith([6]);
    await user.keyboard("{End}");
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "10");
    await user.keyboard("{Home}");
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "0");
  });

  it("сохраняет controlled value, вертикальную ориентацию и disabled", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <Slider
        value={[40]}
        orientation="vertical"
        disabled
        aria-label="Громкость"
        onValueChange={onValueChange}
      />,
    );
    const thumb = screen.getByRole("slider");
    expect(thumb).toHaveAttribute("aria-orientation", "vertical");
    expect(thumb).toHaveAttribute("data-disabled");
    expect(thumb).not.toHaveAttribute("tabindex");
    await user.tab();
    await user.keyboard("{ArrowUp}");
    expect(onValueChange).not.toHaveBeenCalled();
    rerender(
      <Slider value={[60]} orientation="vertical" aria-label="Громкость" />,
    );
    expect(thumb).toHaveAttribute("aria-valuenow", "60");
  });
});
