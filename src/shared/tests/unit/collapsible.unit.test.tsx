import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../../ui/collapsible";

describe("Collapsible", () => {
  it("раскрывается с клавиатуры и передаёт ref, классы и слоты", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const ref = createRef<HTMLDivElement>();
    const triggerRef = createRef<HTMLButtonElement>();
    const contentRef = createRef<HTMLDivElement>();
    render(
      <Collapsible
        ref={ref}
        className="custom-root"
        onOpenChange={onOpenChange}
      >
        <CollapsibleTrigger ref={triggerRef}>Подробности</CollapsibleTrigger>
        <CollapsibleContent ref={contentRef}>Содержимое</CollapsibleContent>
      </Collapsible>,
    );
    const trigger = screen.getByRole("button", { name: "Подробности" });
    expect(ref.current).toHaveAttribute("data-slot", "collapsible");
    expect(ref.current).toHaveClass("custom-root");
    expect(triggerRef.current).toBe(trigger);
    expect(trigger).toHaveAttribute("data-slot", "collapsible-trigger");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.tab();
    await user.keyboard("{Enter}");
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(contentRef.current).toHaveAttribute(
      "data-slot",
      "collapsible-content",
    );
    expect(contentRef.current).toHaveAttribute(
      "id",
      trigger.getAttribute("aria-controls"),
    );
    expect(screen.getByText("Содержимое")).toBeVisible();
    await user.keyboard(" ");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("сохраняет controlled open, disabled и asChild", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <Collapsible open disabled onOpenChange={onOpenChange}>
        <CollapsibleTrigger asChild>
          <button>Открыть</button>
        </CollapsibleTrigger>
        <CollapsibleContent>Содержимое</CollapsibleContent>
      </Collapsible>,
    );
    const trigger = screen.getByRole("button");
    expect(trigger).toBeDisabled();
    expect(trigger).toHaveAttribute("data-slot", "collapsible-trigger");
    await user.click(trigger);
    expect(onOpenChange).not.toHaveBeenCalled();
    rerender(
      <Collapsible open={false}>
        <CollapsibleTrigger>Открыть</CollapsibleTrigger>
        <CollapsibleContent>Содержимое</CollapsibleContent>
      </Collapsible>,
    );
    expect(screen.queryByText("Содержимое")).not.toBeInTheDocument();
  });
});
